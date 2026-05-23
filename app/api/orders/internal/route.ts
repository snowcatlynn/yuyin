import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { parseDateOnly, toOrderDTO } from "@/lib/server/order-mapper"
import { getItalyBillingDateFromDate } from "@/lib/billing"
import type { CreateInternalOrderInput } from "@/lib/order-types"
import { checkRateLimit } from "@/lib/server/rate-limit"
import { getRequestIP } from "@/lib/server/request-meta"

export const dynamic = 'force-dynamic'

const INTERNAL_CREATE_LIMIT = 20
const INTERNAL_CREATE_WINDOW_MS = 10 * 60 * 1000

export async function POST(request: Request) {
  try {
    const ip = getRequestIP(request)
    const rate = checkRateLimit(`orders:internal:${ip}`, INTERNAL_CREATE_LIMIT, INTERNAL_CREATE_WINDOW_MS)
    if (!rate.allowed) {
      return NextResponse.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 })
    }

    const body = (await request.json()) as CreateInternalOrderInput
    const players = body.players.map((name) => name.trim()).filter(Boolean)
    const createdBy = body.created_by?.trim() ?? ""

    if (!body.order_no || !body.type || !body.boss || !createdBy || players.length === 0 || !body.amount) {
      return NextResponse.json({ error: "Invalid order payload" }, { status: 400 })
    }

    if (!body.confirm_ack) {
      return NextResponse.json({ error: "请勾选确认声明" }, { status: 400 })
    }

    const orderType = await prisma.orderType.findFirst({
      where: { name: body.type, enabled: true },
    })

    if (!orderType) {
      return NextResponse.json({ error: "Invalid order type" }, { status: 400 })
    }

    const dbPlayers = await prisma.player.findMany({
      where: {
        name: { in: players },
      },
    })

    const foundNames = dbPlayers.map((p) => p.name)
    const missingPlayers = players.filter((name) => !foundNames.includes(name))
    if (missingPlayers.length > 0) {
      return NextResponse.json(
        { error: `打手 ${missingPlayers.join(", ")} 不存在，请先添加` },
        { status: 400 }
      )
    }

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

    if (body.type === "绝密体验单" || body.type === "绝密正常单") {
      const hasTopSecretPlayer = dbPlayers.some((p) => p.rating === 2)
      if (!hasTopSecretPlayer) {
        return NextResponse.json(
          { error: `“${body.type}”订单中必须包含至少一名绝密级别的打手` },
          { status: 400 }
        )
      }
    }

    const billingDate = getItalyBillingDateFromDate(new Date())
    const completionCode = Math.floor(1000 + Math.random() * 9000).toString()
    const order = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          orderNo: body.order_no,
          date: parseDateOnly(billingDate),
          type: body.type,
          boss: body.boss,
          createdBy,
          players,
          amount: body.amount,
          guarantee: body.guarantee,
          splitAmount: body.split_amount,
          notes: body.notes,
          status: "pending",
          completionCode,
        },
      })

      await tx.orderAudit.create({
        data: {
          orderId: createdOrder.id,
          actor: createdBy,
          changes: {
            action: "create",
            source: "internal",
            order_no: createdOrder.orderNo,
            ip,
          },
        },
      })

      return createdOrder
    })

    console.info(`[orders:internal] ip=${ip} by=${createdBy} order_no=${body.order_no}`)

    return NextResponse.json(toOrderDTO(order))
  } catch (error) {
    console.error("Failed to create internal order:", error)
    return NextResponse.json({ error: "Failed to create internal order" }, { status: 500 })
  }
}

