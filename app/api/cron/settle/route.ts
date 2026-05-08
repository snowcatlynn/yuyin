import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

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
    const s = await (tx as unknown as { settlement: SettlementClient }).settlement.create({
      data: {
        createdBy: ADMIN_NAME,
        startCompletedAt,
        endCompletedAt,
        orderCount: orders.length,
        totalAmount,
        totalPlayerIncome,
        platformIncome,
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
