import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderDTO } from "@/lib/server/order-mapper"
import { getItalyBillingWindow } from "@/lib/billing"

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get("date")
    const player = searchParams.get("player")?.trim()

    if (!date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 })
    }

    const { start, end } = getItalyBillingWindow(date)
    const orders = await prisma.order.findMany({
      where: {
        status: "completed",
        completedAt: {
          gte: start,
          lt: end,
        },
        ...(player ? { players: { has: player } } : {}),
      },
      orderBy: { completedAt: "asc" },
    })

    return NextResponse.json(orders.map(toOrderDTO))
  } catch (error) {
    console.error("Failed to fetch completed orders:", error)
    return NextResponse.json({ error: "Failed to fetch completed orders" }, { status: 500 })
  }
}

