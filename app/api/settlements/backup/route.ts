import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderDTO } from "@/lib/server/order-mapper"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
} from "@/lib/server/admin-auth"

export const dynamic = 'force-dynamic'

function extractToken(cookieHeader: string | null, cookieName: string) {
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.split("=")
    .slice(1)
    .join("=")
}

export async function GET(request: Request) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const fromOrderNo = searchParams.get("from_order_no")?.trim()
  if (!fromOrderNo) {
    return NextResponse.json({ error: "from_order_no is required" }, { status: 400 })
  }

  const startOrder = await prisma.order.findUnique({
    where: { orderNo: fromOrderNo },
  })

  if (!startOrder || startOrder.status !== "completed" || !startOrder.completedAt) {
    return NextResponse.json({ error: "起始订单不存在或未完成" }, { status: 400 })
  }

  const orders = await prisma.order.findMany({
    where: {
      status: "completed",
      completedAt: { gte: startOrder.completedAt },
    },
    orderBy: { completedAt: "asc" },
  })

  return NextResponse.json(orders.map(toOrderDTO))
}

