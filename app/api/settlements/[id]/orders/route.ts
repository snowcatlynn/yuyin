import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderDTO } from "@/lib/server/order-mapper"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
} from "@/lib/server/admin-auth"

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ id: string }>
}

function extractToken(cookieHeader: string | null, cookieName: string) {
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.split("=")
    .slice(1)
    .join("=")
}

export async function GET(request: Request, context: RouteContext) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: "settlement id is required" }, { status: 400 })
  }

  const orders = await prisma.order.findMany({
    where: { settlementId: id },
    orderBy: { completedAt: "asc" },
  })

  return NextResponse.json(orders.map(toOrderDTO))
}

