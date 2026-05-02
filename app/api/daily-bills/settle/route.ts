import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getItalyBillingDateFromDate } from "@/lib/billing"
import { parseDateOnly } from "@/lib/server/order-mapper"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
} from "@/lib/server/admin-auth"

const ADMIN_NAME = process.env.ADMIN_NAME || "admin"

type DailyBillClient = {
  findMany: (args: { select: { date: true } }) => Promise<{ date: Date }[]>
  createMany: (args: {
    data: Array<{
      date: Date
      orderCount: number
      totalAmount: number
      totalPlayerIncome: number
      platformIncome: number
      addedBy: string
    }>
    skipDuplicates: boolean
  }) => Promise<{ count: number }>
}

const dailyBillClient = (prisma as unknown as { dailyBill?: DailyBillClient }).dailyBill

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

  if (!dailyBillClient) {
    return NextResponse.json({ error: "DailyBill 未生成，请运行 prisma generate 并部署迁移" }, { status: 500 })
  }

  const orders = await prisma.order.findMany({
    where: { status: "completed" },
    orderBy: { completedAt: "asc" },
  })

  const billMap = new Map<string, { date: string; orderCount: number; totalAmount: number; totalPlayerIncome: number }>()
  for (const order of orders) {
    const billingDate = order.completedAt
      ? getItalyBillingDateFromDate(order.completedAt)
      : order.date.toISOString().slice(0, 10)
    const entry = billMap.get(billingDate) ?? {
      date: billingDate,
      orderCount: 0,
      totalAmount: 0,
      totalPlayerIncome: 0,
    }
    const playerIncome = order.splitAmount.reduce((sum, value) => sum + Number(value), 0)

    entry.orderCount += 1
    entry.totalAmount += Number(order.amount)
    entry.totalPlayerIncome += playerIncome
    billMap.set(billingDate, entry)
  }

  const existing = await dailyBillClient.findMany({
    select: { date: true },
  })
  const existingSet = new Set(existing.map((bill) => bill.date.toISOString().slice(0, 10)))

  const toCreate = Array.from(billMap.values()).filter((bill) => !existingSet.has(bill.date))
  if (toCreate.length === 0) {
    return NextResponse.json({ created_count: 0, dates: [] })
  }

  const result = await dailyBillClient.createMany({
    data: toCreate.map((bill) => ({
      date: parseDateOnly(bill.date),
      orderCount: bill.orderCount,
      totalAmount: bill.totalAmount,
      totalPlayerIncome: bill.totalPlayerIncome,
      platformIncome: bill.totalAmount - bill.totalPlayerIncome,
      addedBy: ADMIN_NAME,
    })),
    skipDuplicates: true,
  })

  return NextResponse.json({
    created_count: result.count,
    dates: toCreate.map((bill) => bill.date),
  })
}
