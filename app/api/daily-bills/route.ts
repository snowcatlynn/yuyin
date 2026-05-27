import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getItalyBillingDateFromDate, getItalyBillingWindow } from "@/lib/billing"
import { parseDateOnly } from "@/lib/server/order-mapper"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
  getAdminUserById,
} from "@/lib/server/admin-auth"

export const dynamic = 'force-dynamic'

const ADMIN_NAME = process.env.ADMIN_NAME || "admin"

type StoredDailyBill = {
  date: Date
  orderCount: number
  totalAmount: number
  totalPlayerIncome: number
  platformIncome: number
  addedAt: Date
  addedBy: string
}

type DailyBillClient = {
  findMany: (args: { orderBy?: { date: "asc" | "desc" } }) => Promise<StoredDailyBill[]>
  findUnique: (args: { where: { date: Date } }) => Promise<StoredDailyBill | null>
  create: (args: { data: {
    date: Date
    orderCount: number
    totalAmount: number
    totalPlayerIncome: number
    platformIncome: number
    addedBy: string
  } }) => Promise<StoredDailyBill>
}

const dailyBillClient = (prisma as unknown as { dailyBill: DailyBillClient }).dailyBill

type DailyBillDTO = {
  date: string
  order_count: number
  total_amount: number
  total_player_income: number
  platform_income: number
  added_at?: string
  added_by?: string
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

function toDateKey(date: Date) {
  return date.toISOString().slice(0, 10)
}

function toDailyBillDTO(bill: {
  date: Date
  orderCount: number
  totalAmount: number
  totalPlayerIncome: number
  platformIncome: number
  addedAt?: Date | null
  addedBy?: string | null
}): DailyBillDTO {
  return {
    date: toDateKey(bill.date),
    order_count: bill.orderCount,
    total_amount: bill.totalAmount,
    total_player_income: bill.totalPlayerIncome,
    platform_income: bill.platformIncome,
    added_at: bill.addedAt?.toISOString(),
    added_by: bill.addedBy ?? undefined,
  }
}

export async function GET(request: Request) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canReadBills) {
    return NextResponse.json({ error: "无权限查看账单记录" }, { status: 403 })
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

  const storedBills = await dailyBillClient.findMany({
    orderBy: { date: "desc" },
  })
  const storedMap = new Map<string, StoredDailyBill>(
    storedBills.map((bill) => [bill.date.toISOString().slice(0, 10), bill])
  )

  const merged: DailyBillDTO[] = []

  for (const entry of billMap.values()) {
    const stored = storedMap.get(entry.date)
    if (stored) {
      merged.push(
        toDailyBillDTO({
          date: stored.date,
          orderCount: stored.orderCount,
          totalAmount: Number(stored.totalAmount),
          totalPlayerIncome: Number(stored.totalPlayerIncome),
          platformIncome: Number(stored.platformIncome),
          addedAt: stored.addedAt,
          addedBy: stored.addedBy,
        })
      )
    } else {
      merged.push(
        toDailyBillDTO({
          date: parseDateOnly(entry.date),
          orderCount: entry.orderCount,
          totalAmount: entry.totalAmount,
          totalPlayerIncome: entry.totalPlayerIncome,
          platformIncome: entry.totalAmount - entry.totalPlayerIncome,
        })
      )
    }
  }

  for (const stored of storedBills) {
    const dateKey = stored.date.toISOString().slice(0, 10)
    if (billMap.has(dateKey)) continue

    merged.push(
      toDailyBillDTO({
        date: stored.date,
        orderCount: stored.orderCount,
        totalAmount: Number(stored.totalAmount),
        totalPlayerIncome: Number(stored.totalPlayerIncome),
        platformIncome: Number(stored.platformIncome),
        addedAt: stored.addedAt,
        addedBy: stored.addedBy,
      })
    )
  }

  merged.sort((a, b) => b.date.localeCompare(a.date))

  return NextResponse.json(merged)
}

export async function POST(request: Request) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canWriteBills) {
    return NextResponse.json({ error: "无权限管理账单记录" }, { status: 403 })
  }

  const payload = (await request.json()) as { date?: string }
  const date = payload.date?.trim()
  if (!date) {
    return NextResponse.json({ error: "date is required" }, { status: 400 })
  }

  const existing = await dailyBillClient.findUnique({
    where: { date: parseDateOnly(date) },
  })

  if (existing) {
    return NextResponse.json(
      toDailyBillDTO({
        date: existing.date,
        orderCount: existing.orderCount,
        totalAmount: Number(existing.totalAmount),
        totalPlayerIncome: Number(existing.totalPlayerIncome),
        platformIncome: Number(existing.platformIncome),
        addedAt: existing.addedAt,
        addedBy: existing.addedBy,
      })
    )
  }

  const { start, end } = getItalyBillingWindow(date)
  const orders = await prisma.order.findMany({
    where: {
      status: "completed",
      completedAt: {
        gte: start,
        lt: end,
      },
    },
    orderBy: { completedAt: "asc" },
  })

  if (orders.length === 0) {
    return NextResponse.json({ error: "该日期没有已完成订单" }, { status: 400 })
  }

  const orderCount = orders.length
  const totalAmount = orders.reduce((sum, order) => sum + Number(order.amount), 0)
  const totalPlayerIncome = orders.reduce(
    (sum, order) => sum + order.splitAmount.reduce((inner, value) => inner + Number(value), 0),
    0
  )
  const platformIncome = totalAmount - totalPlayerIncome

  const created = await dailyBillClient.create({
    data: {
      date: parseDateOnly(date),
      orderCount,
      totalAmount,
      totalPlayerIncome,
      platformIncome,
      addedBy: user.username,
    },
  })

  return NextResponse.json(
    toDailyBillDTO({
      date: created.date,
      orderCount: created.orderCount,
      totalAmount: Number(created.totalAmount),
      totalPlayerIncome: Number(created.totalPlayerIncome),
      platformIncome: Number(created.platformIncome),
      addedAt: created.addedAt,
      addedBy: created.addedBy,
    })
  )
}
