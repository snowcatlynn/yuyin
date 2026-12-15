import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  createAdminSessionToken,
  getAdminSessionCookieName,
  getAdminSessionCookieOptions,
} from "@/lib/server/admin-auth"
import { checkRateLimit } from "@/lib/server/rate-limit"
import { getRequestIP } from "@/lib/server/request-meta"

export const dynamic = 'force-dynamic'

const LOGIN_LIMIT = 5
const LOGIN_WINDOW_MS = 10 * 60 * 1000

export async function POST(request: Request) {
  const ip = getRequestIP(request)
  const payload = (await request.json().catch(() => ({}))) as { password?: string }
  const password = payload.password?.trim() ?? ""

  if (!password) {
    return NextResponse.json({ error: "请输入密码" }, { status: 400 })
  }

  const rate = checkRateLimit(`admin-login:${ip}`, LOGIN_LIMIT, LOGIN_WINDOW_MS)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "请求过于频繁，请稍后再试" },
      { status: 429, headers: { "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)) } }
    )
  }

  // 1. Check if user table is empty and auto-seed if needed (only in non-production)
  const userCount = await prisma.user.count()
  if (process.env.NODE_ENV !== "production" && userCount === 0) {
    await prisma.user.create({
      data: {
        username: "admin",
        displayName: "管理员",
        passcode: "admin123",
        canReadPlayers: true,
        canWritePlayers: true,
        canWritePlayerMargin: true,
        canWritePlayerRating: true,
        canWritePlayerStatus: true,
        canReadOrders: true,
        canWriteOrders: true,
        canReadBills: true,
        canWriteBills: true,
        canReadSettlements: true,
        canWriteSettlements: true,
        canReadTypes: true,
        canWriteTypes: true,
      }
    })
  }

  // 2. Query user by passcode
  const user = await prisma.user.findUnique({
    where: { passcode: password }
  })

  if (!user) {
    return NextResponse.json({ error: "密码错误" }, { status: 401 })
  }

  // 3. Create session token
  const token = createAdminSessionToken(user.id)
  const response = NextResponse.json({ ok: true })
  response.cookies.set(getAdminSessionCookieName(), token, getAdminSessionCookieOptions())

  return response
}
