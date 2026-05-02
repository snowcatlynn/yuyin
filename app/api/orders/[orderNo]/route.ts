import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { parseDateOnly, toOrderDTO } from "@/lib/server/order-mapper"
import type { OrderStatus } from "@/lib/order-types"
import { getItalyBillingDateFromDate } from "@/lib/billing"

interface RouteContext {
  params: Promise<{ orderNo: string }>
}

export async function GET(_: Request, context: RouteContext) {
  try {
    const { orderNo } = await context.params
    const order = await prisma.order.findUnique({
      where: { orderNo },
    })

    if (!order) {
      return NextResponse.json(null, { status: 404 })
    }

    return NextResponse.json(toOrderDTO(order))
  } catch (error) {
    console.error("Failed to fetch order:", error)
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { orderNo } = await context.params
    const payload = (await request.json()) as {
      action?: "complete"
      completedBy?: string
      status?: OrderStatus
    }
    const shouldComplete = payload.action === "complete" || payload.status === "completed"

    const completedAt = shouldComplete ? new Date() : null
    const completedDate = completedAt ? parseDateOnly(getItalyBillingDateFromDate(completedAt)) : null
    const order = await prisma.order.update({
      where: { orderNo },
      data: shouldComplete
        ? {
            status: "completed",
            completedAt,
            completedBy: payload.completedBy?.trim() || "未知",
            date: completedDate ?? undefined,
          }
        : {
            status: payload.status,
          },
    })

    return NextResponse.json(toOrderDTO(order))
  } catch (error) {
    console.error("Failed to update order:", error)
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 })
  }
}

