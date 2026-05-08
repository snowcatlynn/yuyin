import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'

function toIso(date: Date | null | undefined) {
  return date ? date.toISOString() : undefined
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const name = searchParams.get("name")?.trim()
  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 })
  }

  const latestSettlement = await prisma.settlement.findFirst({
    select: { endCompletedAt: true },
    orderBy: { createdAt: "desc" },
  })

  const cycleStart = latestSettlement?.endCompletedAt

  const orders = await prisma.order.findMany({
    where: {
      status: "completed",
      players: { has: name },
      ...(cycleStart ? { completedAt: { gt: cycleStart } } : {}),
    },
    orderBy: { completedAt: "asc" },
  })

  const orderItems = orders.map((order) => {
    const index = order.players.findIndex((player) => player === name)
    const splitAmount = index >= 0 ? Number(order.splitAmount[index] ?? 0) : 0
    return {
      order_no: order.orderNo,
      type: order.type,
      boss: order.boss,
      date: order.date.toISOString().slice(0, 10),
      completed_at: toIso(order.completedAt),
      amount: Number(order.amount),
      split_amount: splitAmount,
    }
  })

  const totalAmount = orderItems.reduce((sum, item) => sum + item.split_amount, 0)
  const actualIncome = Number((totalAmount * 0.97).toFixed(2))

  return NextResponse.json({
    player: name,
    cycle_start: toIso(cycleStart),
    cycle_end: new Date().toISOString(),
    total_amount: Number(totalAmount.toFixed(2)),
    actual_income: actualIncome,
    orders: orderItems,
  })
}

