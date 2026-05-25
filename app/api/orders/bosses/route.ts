import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { checkRateLimit } from "@/lib/server/rate-limit"
import { getRequestIP } from "@/lib/server/request-meta"

export const dynamic = 'force-dynamic'

const BOSSES_LIMIT = 20
const BOSSES_WINDOW_MS = 60 * 1000

export async function GET(request: Request) {
  try {
    const ip = getRequestIP(request)
    const rate = checkRateLimit(`orders:bosses:${ip}`, BOSSES_LIMIT, BOSSES_WINDOW_MS)
    if (!rate.allowed) {
      return NextResponse.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 })
    }

    const { searchParams } = new URL(request.url)
    const query = searchParams.get("q")?.trim() ?? ""

    const orders = await prisma.order.findMany({
      where: {
        isDeleted: false,
        ...(query
          ? {
              boss: {
                contains: query,
                mode: "insensitive",
              },
            }
          : {}),
      },
      select: { boss: true },
      distinct: ["boss"],
      orderBy: { boss: "asc" },
      take: query ? 10 : undefined,
    })

    console.info(`[orders:bosses] ip=${ip} q=${query}`)
    return NextResponse.json(orders.map((order) => order.boss))
  } catch (error) {
    console.error("Failed to fetch bosses:", error)
    return NextResponse.json({ error: "Failed to fetch bosses" }, { status: 500 })
  }
}

