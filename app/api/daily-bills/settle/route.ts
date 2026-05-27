import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
  getAdminUserById,
} from "@/lib/server/admin-auth"

export const dynamic = 'force-dynamic'

const ADMIN_NAME = process.env.ADMIN_NAME || "admin"

type SettlementClient = {
  create: (args: { data: {
    createdBy: string
    startCompletedAt: Date
    endCompletedAt: Date
    orderCount: number
    totalAmount: number
    totalPlayerIncome: number
    platformIncome: number
    marginDeductions?: Record<string, number> | null
  } }) => Promise<{ id: string }>
}

function extractToken(cookieHeader: string | null, cookieName: string) {
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.split("=")
    .slice(1)
    .join("=")
}

export async function POST(request: Request) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canWriteSettlements) {
    return NextResponse.json({ error: "无权限执行结算操作" }, { status: 403 })
  }

  const settlementClient = (prisma as unknown as { settlement?: SettlementClient }).settlement
  if (!settlementClient) {
    return NextResponse.json({ error: "Settlement 未生成，请运行 prisma generate 并部署迁移" }, { status: 500 })
  }

  const orders = await prisma.order.findMany({
    where: { status: "completed", settlementId: null },
    orderBy: { completedAt: "asc" },
  })

  if (orders.length === 0) {
    return NextResponse.json({ created_count: 0, dates: [] })
  }

  const totalAmount = orders.reduce((sum, order) => sum + Number(order.amount), 0)
  const totalPlayerIncome = orders.reduce(
    (sum, order) => sum + order.splitAmount.reduce((inner, value) => inner + Number(value), 0),
    0
  )
  const platformIncome = totalAmount - totalPlayerIncome
  const startCompletedAt = orders[0].completedAt as Date
  const endCompletedAt = orders[orders.length - 1].completedAt as Date
  const settledAt = new Date()

  await prisma.$transaction(async (tx) => {
    // 1. Find all unique players in these orders
    const uniquePlayers = Array.from(new Set(orders.flatMap(o => o.players)))
    
    // 2. Fetch player records who have margin debt
    const playersInDb = await tx.player.findMany({
      where: {
        name: { in: uniquePlayers },
        marginOwed: { gt: 0 }
      }
    })

    // 3. Calculate player gross split payouts in this settlement
    const playerGrossIncome: Record<string, number> = {}
    orders.forEach(order => {
      order.players.forEach((player, i) => {
        const splitVal = Number(order.splitAmount[i] || 0)
        playerGrossIncome[player] = (playerGrossIncome[player] || 0) + splitVal
      })
    })

    // 4. Determine margin deductions
    const marginDeductions: Record<string, number> = {}
    for (const player of playersInDb) {
      const gross = playerGrossIncome[player.name] || 0
      const actual = Number((gross * 0.97).toFixed(2))
      if (actual > 0) {
        const owed = Number(player.marginOwed)
        const deduction = Number(Math.min(owed, actual).toFixed(2))
        if (deduction > 0) {
          marginDeductions[player.name] = deduction
          
          const newOwed = Number((owed - deduction).toFixed(2))
          await tx.player.update({
            where: { id: player.id },
            data: {
              marginOwed: newOwed,
              marginPaid: newOwed <= 0
            }
          })
        }
      }
    }

    const settlement = await (tx as unknown as { settlement: SettlementClient }).settlement.create({
      data: {
        createdBy: user.username,
        startCompletedAt,
        endCompletedAt,
        orderCount: orders.length,
        totalAmount,
        totalPlayerIncome,
        platformIncome,
        marginDeductions,
      },
    })

    await tx.order.updateMany({
      where: { id: { in: orders.map((order) => order.id) } },
      data: {
        settlementId: settlement.id,
        settledAt,
        settledBy: user.username,
      },
    })

    return settlement
  })

  // To maintain compatibility with frontend expected format
  // We just return 1 "date" to represent 1 settlement created
  return NextResponse.json({
    created_count: 1,
    dates: [endCompletedAt.toISOString().slice(0, 10)],
  })
}
