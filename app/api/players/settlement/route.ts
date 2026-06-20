import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { calculatePlayerPayout } from "@/lib/commission"
import { parseDateOnly } from "@/lib/server/order-mapper"

export const dynamic = 'force-dynamic'

function toIso(date: Date | null | undefined) {
  return date ? date.toISOString() : undefined
}

function getThisWeekRange() {
  const now = new Date()
  const day = now.getDay()
  const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1)
  
  const monday = new Date(now.getFullYear(), now.getMonth(), diffToMonday, 0, 0, 0, 0)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  sunday.setHours(23, 59, 59, 999)
  
  return { monday, sunday }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const name = searchParams.get("name")?.trim()
  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 })
  }

  const mode = searchParams.get("mode")?.trim() || "pending_settlement"
  const dateStr = searchParams.get("date")?.trim()

  // 1. Date filter (dateStr provided or mode === "date")
  if (dateStr || mode === "date") {
    const targetDateStr = dateStr || new Date().toISOString().slice(0, 10)
    try {
      const targetDate = parseDateOnly(targetDateStr)
      const orders = await prisma.order.findMany({
        where: {
          status: "completed",
          players: { has: name },
          date: targetDate,
          isDeleted: false,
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
          settled_at: toIso(order.settledAt),
          amount: Number(order.amount),
          split_amount: splitAmount,
          status: order.status,
        }
      })

      const totalAmount = orderItems.reduce((sum, item) => sum + item.split_amount, 0)
      const actualIncome = calculatePlayerPayout(totalAmount)

      return NextResponse.json({
        player: name,
        date: targetDateStr,
        total_amount: Number(totalAmount.toFixed(2)),
        actual_income: actualIncome,
        orders: orderItems,
      })
    } catch (err) {
      console.error("Failed to query player settlement by date:", err)
      return NextResponse.json({ error: "Invalid date format" }, { status: 400 })
    }
  }

  // 2. Weekly mode (本周明细)
  if (mode === "weekly") {
    const { monday, sunday } = getThisWeekRange()
    const orders = await prisma.order.findMany({
      where: {
        players: { has: name },
        date: {
          gte: monday,
          lte: sunday,
        },
        isDeleted: false,
      },
      orderBy: [
        { date: "asc" },
        { createdAt: "asc" },
      ],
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
        settled_at: toIso(order.settledAt),
        amount: Number(order.amount),
        split_amount: splitAmount,
        status: order.status,
      }
    })

    // For weekly summary, sum split amounts only for completed orders
    const completedOrders = orderItems.filter(o => o.status === "completed")
    const totalAmount = completedOrders.reduce((sum, item) => sum + item.split_amount, 0)
    const actualIncome = calculatePlayerPayout(totalAmount)

    return NextResponse.json({
      player: name,
      week_start: monday.toISOString().slice(0, 10),
      week_end: sunday.toISOString().slice(0, 10),
      total_amount: Number(totalAmount.toFixed(2)),
      actual_income: actualIncome,
      orders: orderItems,
    })
  }

  // 3. Pending Settlement mode (待结算订单 - default)
  const orders = await prisma.order.findMany({
    where: {
      status: "completed",
      players: { has: name },
      settlementId: null,
      isDeleted: false,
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
      settled_at: toIso(order.settledAt),
      amount: Number(order.amount),
      split_amount: splitAmount,
      status: order.status,
    }
  })

  const totalAmount = orderItems.reduce((sum, item) => sum + item.split_amount, 0)
  const actualIncome = calculatePlayerPayout(totalAmount)

  return NextResponse.json({
    player: name,
    total_amount: Number(totalAmount.toFixed(2)),
    actual_income: actualIncome,
    orders: orderItems,
  })
}
