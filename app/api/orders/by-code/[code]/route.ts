import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderDTO } from "@/lib/server/order-mapper"
import { getRequestIP } from "@/lib/server/request-meta"
import { checkRateLimit } from "@/lib/server/rate-limit"

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ code: string }>
}

const FIND_BY_CODE_LIMIT = 5
const FIND_BY_CODE_WINDOW_MS = 3 * 60 * 1000

export async function GET(request: Request, context: RouteContext) {
  try {
    const ip = getRequestIP(request)
    const rate = checkRateLimit(`orders:by-code:${ip}`, FIND_BY_CODE_LIMIT, FIND_BY_CODE_WINDOW_MS)
    
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "请求过于频繁，请稍后再试" },
        { 
          status: 429, 
          headers: { "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)) } 
        }
      )
    }

    const { code } = await context.params
    const order = await prisma.order.findFirst({
      where: { 
        completionCode: code,
        status: "pending"
      },
      orderBy: { createdAt: "asc" }
    })

    if (!order) {
      return NextResponse.json(null, { status: 404 })
    }

    return NextResponse.json(toOrderDTO(order))
  } catch (error) {
    console.error("Failed to fetch order by code:", error)
    return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 })
  }
}
