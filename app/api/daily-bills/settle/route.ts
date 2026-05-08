import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
} from "@/lib/server/admin-auth"

export const dynamic = 'force-dynamic'

const ADMIN_NAME = process.env.ADMIN_NAME || "admin"

type SettlementClient = {
  create: (args: { data: {
    createdBy: string
    startCompletedAt: Date
    endCompletedAt: Date
    orderCount: number
    totalAmount: number
    totalPlayerIncome: number
    platformIncome: number
  } }) => Promise<{ id: string }>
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

export async function POST(request: Request) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const settlementClient = (prisma as unknown as { settlement?: SettlementClient }).settlement
  if (!settlementClient) {
    return NextResponse.json({ error: "Settlement 未生成，请运行 prisma generate 并部署迁移" }, { status: 500 })
  }

  const orders = await prisma.order.findMany({
    where: { status: "completed", settlementId: null },
    orderBy: { completedAt: "asc" },
  })

  if (orders.length === 0) {
    return NextResponse.json({ created_count: 0, dates: [] })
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

  await prisma.$transaction(async (tx) => {
    const settlement = await (tx as unknown as { settlement: SettlementClient }).settlement.create({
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
        settlementId: settlement.id,
        settledAt,
        settledBy: ADMIN_NAME,
      },
    })

    return settlement
  })

  // To maintain compatibility with frontend expected format
  // We just return 1 "date" to represent 1 settlement created
  return NextResponse.json({
    created_count: 1,
    dates: [endCompletedAt.toISOString().slice(0, 10)],
  })
}
