import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getRequestIP } from "@/lib/server/request-meta"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
  getAdminUserById,
} from "@/lib/server/admin-auth"

export const dynamic = 'force-dynamic'

const EDITABLE_FIELDS = [
  "date",
  "type",
  "boss",
  "players",
  "amount",
  "guarantee",
  "split_amount",
  "notes",
] as const

type UpdateOrderPayload = Partial<{
  date: string
  type: string
  boss: string
  players: string[]
  amount: number
  guarantee?: number
  split_amount: number[]
  notes?: string
}>

function extractToken(cookieHeader: string | null, cookieName: string) {
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.split("=")
    .slice(1)
    .join("=")
}

export async function PATCH(request: Request, context: { params: Promise<{ orderNo: string }> }) {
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

  const payload = (await request.json()) as UpdateOrderPayload
  const order = await prisma.order.findUnique({ where: { orderNo } })

  if (!order) {
    return NextResponse.json({ error: "订单不存在" }, { status: 404 })
  }

  if (order.status === "completed") {
    return NextResponse.json({ error: "已结单订单不可修改" }, { status: 403 })
  }

  const players = payload.players?.map((name) => name.trim()).filter(Boolean)
  const splitAmount = payload.split_amount

  if (players && splitAmount && players.length !== splitAmount.length) {
    return NextResponse.json({ error: "陪玩数量与分账数量不一致" }, { status: 400 })
  }

  const finalPlayers = players || order.players
  const finalType = payload.type || order.type

  const dbPlayers = await prisma.player.findMany({
    where: {
      name: { in: finalPlayers },
    },
  })

  const foundNames = dbPlayers.map((p) => p.name)
  const missingPlayers = finalPlayers.filter((name) => !foundNames.includes(name))
  if (missingPlayers.length > 0) {
    return NextResponse.json(
      { error: `打手 ${missingPlayers.join(", ")} 不存在，请先添加` },
      { status: 400 }
    )
  }

  if (players) {
    const inactivePlayers = dbPlayers.filter((p) => !p.isActive)
    if (inactivePlayers.length > 0) {
      return NextResponse.json(
        { error: `打手 ${inactivePlayers.map((p) => p.name).join(", ")} 处于禁用状态` },
        { status: 400 }
      )
    }

    const unpaidPlayers = dbPlayers.filter((p) => !p.marginPaid && !p.freeOfMargin)
    if (unpaidPlayers.length > 0) {
      return NextResponse.json(
        { error: `打手 ${unpaidPlayers.map((p) => p.name).join(", ")} 押金未缴纳，无法派单` },
        { status: 400 }
      )
    }

    const issuePlayers = dbPlayers.filter((p) => p.status !== null)
    if (issuePlayers.length > 0) {
      const getStatusText = (status: number | null) => {
        switch (status) {
          case 1: return "客诉"
          case 2: return "需重考"
          case 3: return "押金未缴纳"
          case 4: return "其他"
          default: return "异常"
        }
      }
      const details = issuePlayers.map((p) => `${p.name} (${getStatusText(p.status)})`).join(", ")
      return NextResponse.json(
        { error: `打手状态异常，无法派单：${details}` },
        { status: 400 }
      )
    }
  }

  if (finalType === "绝密体验单" || finalType === "绝密正常单") {
    const hasTopSecretPlayer = dbPlayers.some((p) => p.rating === 2)
    if (!hasTopSecretPlayer) {
      return NextResponse.json(
        { error: `“${finalType}”订单中必须包含至少一名绝密级别的打手` },
        { status: 400 }
      )
    }
  }

  const changes: Record<string, { before: unknown; after: unknown }> = {}

  for (const field of EDITABLE_FIELDS) {
    const nextValue = payload[field]
    if (typeof nextValue === "undefined") continue

    const currentValue = (order as Record<string, unknown>)[field]
    const normalizedNext = field === "players"
      ? players
      : field === "split_amount"
        ? splitAmount
        : nextValue

    const isEqual = JSON.stringify(currentValue) === JSON.stringify(normalizedNext)
    if (!isEqual) {
      changes[field] = { before: currentValue, after: normalizedNext }
    }
  }

  if (Object.keys(changes).length === 0) {
    return NextResponse.json({ error: "没有变更内容" }, { status: 400 })
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.order.update({
      where: { orderNo },
      data: {
        ...(typeof payload.date === "string" ? { date: new Date(`${payload.date}T00:00:00.000Z`) } : {}),
        ...(typeof payload.type === "string" ? { type: payload.type } : {}),
        ...(typeof payload.boss === "string" ? { boss: payload.boss } : {}),
        ...(players ? { players } : {}),
        ...(typeof payload.amount === "number" ? { amount: payload.amount } : {}),
        ...(payload.guarantee !== undefined ? { guarantee: payload.guarantee } : {}),
        ...(splitAmount ? { splitAmount } : {}),
        ...(typeof payload.notes === "string" ? { notes: payload.notes } : payload.notes === null ? { notes: null } : {}),
      },
    })

    await tx.orderAudit.create({
      data: {
        orderId: order.id,
        actor: user.username,
        changes: changes as unknown as object,
      },
    })

    return result
  })

  console.info(`[orders:admin-edit] ip=${ip} order_no=${orderNo} actor=${user.username}`)

  return NextResponse.json({ ok: true, order: updated })
}

export async function DELETE(request: Request, context: { params: Promise<{ orderNo: string }> }) {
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
    return NextResponse.json({ error: "无权限删除订单" }, { status: 403 })
  }

  const order = await prisma.order.findUnique({ where: { orderNo } })

  if (!order) {
    return NextResponse.json({ error: "订单不存在" }, { status: 404 })
  }

  if (order.status !== "cancelled") {
    return NextResponse.json({ error: "只有已取消的订单才能被删除" }, { status: 400 })
  }

  const updated = await prisma.order.update({
    where: { orderNo },
    data: { isDeleted: true },
  })

  await prisma.orderAudit.create({
    data: {
      orderId: order.id,
      actor: user.username,
      changes: { action: "delete_order", ip },
    },
  })

  console.info(`[orders:admin-delete] ip=${ip} order_no=${orderNo} actor=${user.username}`)

  return NextResponse.json({ ok: true })
}
