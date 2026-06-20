import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { calculatePlayerPayout } from "@/lib/commission"

export const dynamic = 'force-dynamic'

const ADMIN_NAME = "System Cron"

type SettlementClient = {
  create: (args: {
    data: {
      createdBy: string
      startCompletedAt: Date
      endCompletedAt: Date
      orderCount: number
      totalAmount: number
      totalPlayerIncome: number
      platformIncome: number
      marginDeductions?: Record<string, number> | null
    }
  }) => Promise<{ id: string }>
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization")
  const userAgent = request.headers.get("user-agent")

  // 如果配置了 CRON_SECRET，强制验证
  if (process.env.CRON_SECRET) {
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  } else {
    // 否则退化为只验证 User-Agent (Vercel Cron 会携带特定的 UA)
    if (userAgent !== "vercel-cron/1.0") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  const settlementClient = (prisma as unknown as { settlement?: SettlementClient }).settlement
  if (!settlementClient) {
    return NextResponse.json({ error: "Settlement 未生成" }, { status: 500 })
  }

  const orders = await prisma.order.findMany({
    where: { status: "completed", settlementId: null },
    orderBy: { completedAt: "asc" },
  })

  if (orders.length === 0) {
    return NextResponse.json({ created_count: 0 })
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

  const settlement = await prisma.$transaction(async (tx) => {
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

    const s = await (tx as unknown as { settlement: SettlementClient }).settlement.create({
      data: {
        createdBy: ADMIN_NAME,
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
        settlementId: s.id,
        settledAt,
        settledBy: ADMIN_NAME,
      },
    })

    return s
  })

  return NextResponse.json({
    created_count: 1,
    settlement_id: settlement.id,
  })
}
