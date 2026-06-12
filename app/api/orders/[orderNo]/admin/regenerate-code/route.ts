import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getRequestIP } from "@/lib/server/request-meta"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
  getAdminUserById,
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

export async function POST(request: Request, context: { params: Promise<{ orderNo: string }> }) {
  const ip = getRequestIP(request)
  const { orderNo } = await context.params
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())

  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canWriteOrders) {
    return NextResponse.json({ error: "无权限修改订单" }, { status: 403 })
  }

  const order = await prisma.order.findUnique({ where: { orderNo } })
  if (!order) {
    return NextResponse.json({ error: "订单不存在" }, { status: 404 })
  }

  if (order.status !== "pending") {
    return NextResponse.json({ error: "只有待处理的订单才能重新生成结单码" }, { status: 400 })
  }

  const newCompletionCode = Math.floor(1000 + Math.random() * 9000).toString()

  await prisma.order.update({
    where: { orderNo },
    data: { completionCode: newCompletionCode },
  })

  await prisma.orderAudit.create({
    data: {
      orderId: order.id,
      actor: user.username,
      changes: {
        completion_code: { before: order.completionCode, after: newCompletionCode }
      },
    },
  })

  console.info(`[orders:admin-regenerate-code] ip=${ip} order_no=${orderNo} actor=${user.username} new_code=${newCompletionCode}`)

  return NextResponse.json({ ok: true, completion_code: newCompletionCode })
}
