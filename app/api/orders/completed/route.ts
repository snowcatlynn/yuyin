import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { parseDateOnly, toOrderDTO } from "@/lib/server/order-mapper"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const date = searchParams.get("date")

    if (!date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 })
    }

    const orders = await prisma.order.findMany({
      where: {
        date: parseDateOnly(date),
        status: "completed",
      },
      orderBy: { createdAt: "asc" },
    })

    return NextResponse.json(orders.map(toOrderDTO))
  } catch (error) {
    console.error("Failed to fetch completed orders:", error)
    return NextResponse.json({ error: "Failed to fetch completed orders" }, { status: 500 })
  }
}

