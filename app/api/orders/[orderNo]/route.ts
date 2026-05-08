import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { parseDateOnly, toOrderDTO } from "@/lib/server/order-mapper"
import type { OrderStatus } from "@/lib/order-types"
import { getItalyBillingDateFromDate } from "@/lib/billing"

export const dynamic = 'force-dynamic'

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
      completionCode?: string
    }
    const shouldComplete = payload.action === "complete" || payload.status === "completed"

    if (shouldComplete && payload.completionCode) {
      if (payload.completionCode === "0000") {
        return NextResponse.json({ error: "禁止使用初始结单码" }, { status: 400 })
      }
      
      const existingOrder = await prisma.order.findUnique({ where: { orderNo } })
      if (!existingOrder) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 })
      }
      if (existingOrder.completionCode !== payload.completionCode) {
        return NextResponse.json({ error: "结单码错误" }, { status: 400 })
      }
    }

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

    if (shouldComplete && payload.completionCode) {
      const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "Unknown IP"
      await prisma.orderAudit.create({
        data: {
          orderId: order.id,
          actor: payload.completedBy?.trim() || "未知",
          changes: {
            action: "complete_order",
            ip,
            completionCode: payload.completionCode,
          },
        },
      })
    }

    return NextResponse.json(toOrderDTO(order))
  } catch (error) {
    console.error("Failed to update order:", error)
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 })
  }
}

