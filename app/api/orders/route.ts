import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderDTO, parseDateOnly } from "@/lib/server/order-mapper"
import { getItalyBillingDateFromDate } from "@/lib/billing"
import type { CreateOrderInput } from "@/lib/order-types"
import {
  getDispatchSessionCookieName,
  hashDispatchSessionToken,
} from "@/lib/server/dispatch-auth"
import { getRequestIP } from "@/lib/server/request-meta"
import { checkRateLimit } from "@/lib/server/rate-limit"

const ORDER_CREATE_LIMIT = 30
const ORDER_CREATE_WINDOW_MS = 10 * 60 * 1000

export async function GET() {
  try {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(orders.map(toOrderDTO))
  } catch (error) {
    console.error("Failed to fetch orders:", error)
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const ip = getRequestIP(request)
    const rate = checkRateLimit(`orders:create:${ip}`, ORDER_CREATE_LIMIT, ORDER_CREATE_WINDOW_MS)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "请求过于频繁，请稍后再试" },
        { status: 429, headers: { "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)) } }
      )
    }

    const body = (await request.json()) as CreateOrderInput
    const players = body.players.map((name) => name.trim()).filter(Boolean)
    const token = request.headers
      .get("cookie")
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${getDispatchSessionCookieName()}=`))
      ?.split("=")
      .slice(1)
      .join("=")
    const tokenHash = token ? hashDispatchSessionToken(token) : null
    const session = tokenHash
      ? await prisma.dispatchSession.findFirst({
          where: {
            tokenHash,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
        })
      : null
    const createdBy = session?.name ?? null

    if (!body.order_no || !body.type || !body.boss || players.length === 0 || !body.amount) {
      return NextResponse.json({ error: "Invalid order payload" }, { status: 400 })
    }

    if (!createdBy) {
      return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
    }

    const orderType = await prisma.orderType.findFirst({
      where: { name: body.type, enabled: true },
    })

    if (!orderType) {
      return NextResponse.json({ error: "Invalid order type" }, { status: 400 })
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

      if (players.length > 0) {
        await tx.player.createMany({
          data: players.map((name) => ({ name })),
          skipDuplicates: true,
        })
      }

      await tx.orderAudit.create({
        data: {
          orderId: createdOrder.id,
          actor: createdBy ?? "unknown",
          changes: {
            action: "create",
            source: "dispatch",
            order_no: createdOrder.orderNo,
            ip,
          },
        },
      })

      return createdOrder
    })

    console.info(`[orders:create] ip=${ip} by=${createdBy} order_no=${body.order_no}`)

    return NextResponse.json(toOrderDTO(order))
  } catch (error) {
    console.error("Failed to create order:", error)
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 })
  }
}
