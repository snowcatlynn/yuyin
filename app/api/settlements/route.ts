import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { calculatePlayerPayout } from "@/lib/commission"
import { toOrderDTO } from "@/lib/server/order-mapper"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
  getAdminUserById,
} from "@/lib/server/admin-auth"

export const dynamic = 'force-dynamic'

type SettlementRecord = {
  id: string
  createdAt: Date
  createdBy: string
  startCompletedAt: Date
  endCompletedAt: Date
  orderCount: number
  totalAmount: number
  totalPlayerIncome: number
  platformIncome: number
  marginDeductions?: unknown
}

type SettlementClient = {
  findMany: (args: { orderBy: { createdAt: "asc" | "desc" } }) => Promise<SettlementRecord[]>
  create: (args: { data: {
    createdBy: string
    startCompletedAt: Date
    endCompletedAt: Date
    orderCount: number
    totalAmount: number
    totalPlayerIncome: number
    platformIncome: number
    marginDeductions?: unknown
  } }) => Promise<SettlementRecord>
}

const settlementClient = (prisma as unknown as { settlement: SettlementClient }).settlement

function extractToken(cookieHeader: string | null, cookieName: string) {
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.split("=")
    .slice(1)
    .join("=")
}

function toSettlementDTO(settlement: SettlementRecord) {
  return {
    id: settlement.id,
    created_at: settlement.createdAt.toISOString(),
    created_by: settlement.createdBy,
    start_completed_at: settlement.startCompletedAt.toISOString(),
    end_completed_at: settlement.endCompletedAt.toISOString(),
    order_count: settlement.orderCount,
    total_amount: settlement.totalAmount,
    total_player_income: settlement.totalPlayerIncome,
    platform_income: settlement.platformIncome,
    margin_deductions: settlement.marginDeductions || null,
  }
}

export async function GET(request: Request) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canReadSettlements) {
    return NextResponse.json({ error: "无权限查看清算记录" }, { status: 403 })
  }

  if (!settlementClient) {
    return NextResponse.json({ error: "Settlement 未生成，请运行 prisma generate 并部署迁移" }, { status: 500 })
  }

  const settlements = await settlementClient.findMany({
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json(settlements.map(toSettlementDTO))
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
    return NextResponse.json({ error: "无权限创建清算" }, { status: 403 })
  }

  if (!settlementClient) {
    return NextResponse.json({ error: "Settlement 未生成，请运行 prisma generate 并部署迁移" }, { status: 500 })
  }

  const payload = (await request.json()) as { from_order_no?: string; from_order_id?: string }
  const fromOrderNo = payload.from_order_no?.trim()
  const fromOrderId = payload.from_order_id?.trim()
  if (!fromOrderNo && !fromOrderId) {
    return NextResponse.json({ error: "from_order_no or from_order_id is required" }, { status: 400 })
  }

  const startOrder = await prisma.order.findUnique({
    where: fromOrderId ? { id: fromOrderId } : { orderNo: fromOrderNo as string },
  })

  if (!startOrder || startOrder.status !== "completed" || !startOrder.completedAt) {
    return NextResponse.json({ error: "起始订单不存在或未完成" }, { status: 400 })
  }

  const orders = await prisma.order.findMany({
    where: {
      status: "completed",
      completedAt: { gte: startOrder.completedAt },
      settlementId: null,
    },
    orderBy: { completedAt: "asc" },
  })

  if (orders.length === 0) {
    return NextResponse.json({ error: "没有可清算的订单" }, { status: 400 })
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

  const created = await prisma.$transaction(async (tx) => {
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
      const actual = calculatePlayerPayout(gross)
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

  return NextResponse.json({
    settlement: toSettlementDTO(created),
    orders: orders.map(toOrderDTO),
  })
}
