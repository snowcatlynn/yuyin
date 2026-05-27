import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderDTO, parseDateOnly } from "@/lib/server/order-mapper"
import { getItalyBillingDateFromDate } from "@/lib/billing"
import type { CreateOrderInput } from "@/lib/order-types"
import {
  getDispatchSessionCookieName,
  hashDispatchSessionToken,
} from "@/lib/server/dispatch-auth"
import {
  getAdminSessionCookieName,
  verifyAdminSessionToken,
  getAdminUserById,
} from "@/lib/server/admin-auth"
import { getRequestIP } from "@/lib/server/request-meta"
import { checkRateLimit } from "@/lib/server/rate-limit"

const ORDER_CREATE_LIMIT = 30
const ORDER_CREATE_WINDOW_MS = 10 * 60 * 1000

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
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canReadOrders) {
    return NextResponse.json({ error: "无权限查看订单列表" }, { status: 403 })
  }

  try {
    const orders = await prisma.order.findMany({
      where: { isDeleted: false },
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
    let createdBy = session?.name ?? null
    if (session?.name) {
      const user = await prisma.user.findUnique({
        where: { username: session.name },
      })
      if (user) {
        createdBy = user.displayName
      }
    }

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

    // Validate player rating tiers against order types
    for (const player of dbPlayers) {
      // 1. 陪玩(旧) (rating === 3) 只允许接 陪玩单
      if (player.rating === 3) {
        const isCompanionOrder = orderType?.code === "companion" || body.type === "陪玩单" || body.type.includes("陪玩")
        if (!isCompanionOrder) {
          return NextResponse.json(
            { error: `打手 “${player.name}” 级别为陪玩(旧)，只允许接陪玩订单` },
            { status: 400 }
          )
        }
      }

      // 2. 新的 C D (rating === 7 或 8) 只能接 机密/陪玩
      if (player.rating === 7 || player.rating === 8) {
        const isConfidentialOrCompanion = 
          orderType?.code === "companion" || 
          orderType?.code === "confidential-experience" || 
          orderType?.code === "confidential-normal" ||
          body.type.includes("陪玩") || 
          body.type.includes("机密")
        
        if (!isConfidentialOrCompanion) {
          const ratingLabel = player.rating === 7 ? "C" : "D"
          return NextResponse.json(
            { error: `打手 “${player.name}” 级别为 ${ratingLabel}，只能接机密或陪玩订单` },
            { status: 400 }
          )
        }
      }
    }

    // 3. 绝密订单中必须包含至少一名绝密级别 (绝密(旧)、S、A、B) 的打手
    if (body.type === "绝密体验单" || body.type === "绝密正常单" || body.type.includes("绝密")) {
      const hasPremiumPlayer = dbPlayers.some((p) => [2, 4, 5, 6].includes(p.rating))
      if (!hasPremiumPlayer) {
        return NextResponse.json(
          { error: `“${body.type}”订单中必须包含至少一名绝密或更高评级(S/A/B)的打手` },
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
