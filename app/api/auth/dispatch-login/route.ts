import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  createDispatchSessionToken,
  getDispatchSessionCookieOptions,
  hashDispatchSessionToken,
  SESSION_TTL_MS,
} from "@/lib/server/dispatch-auth"
import { checkRateLimit, resetRateLimit } from "@/lib/server/rate-limit"
import { getRequestIP } from "@/lib/server/request-meta"

export const dynamic = 'force-dynamic'

const LOGIN_LIMIT = 5
const LOGIN_WINDOW_MS = 10 * 60 * 1000

export async function POST(request: Request) {
  const ip = getRequestIP(request)
  const userAgent = request.headers.get("user-agent") ?? undefined
  const payload = (await request.json().catch(() => ({}))) as { password?: string }
  const password = payload.password?.trim() ?? ""

  console.info(`[dispatch-login] ip=${ip} attempt`)

  if (!password) {
    return NextResponse.json({ error: "请输入密码" }, { status: 400 })
  }

  const rateKey = `dispatch-login:${ip}`
  const rate = checkRateLimit(rateKey, LOGIN_LIMIT, LOGIN_WINDOW_MS)
  if (!rate.allowed) {
    const retryAfterSeconds = Math.ceil((rate.resetAt - Date.now()) / 1000)
    return NextResponse.json(
      { error: "请求过于频繁，请稍后再试" },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    )
  }

  // Look up user by passcode in database
  const user = await prisma.user.findUnique({
    where: { passcode: password },
  })

  if (!user) {
    console.warn(`[dispatch-login] ip=${ip} result=deny_passcode_not_found`)
    return NextResponse.json({ error: "密码错误" }, { status: 401 })
  }

  // Check if they have permission to write/create orders
  if (!user.canWriteOrders) {
    console.warn(`[dispatch-login] ip=${ip} username=${user.username} result=deny_no_order_permission`)
    return NextResponse.json({ error: "没有派单权限" }, { status: 403 })
  }

  resetRateLimit(rateKey)

  const token = createDispatchSessionToken(user.displayName)
  const tokenHash = hashDispatchSessionToken(token)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)

  await prisma.$transaction([
    prisma.dispatchSession.updateMany({
      where: { name: user.displayName, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.dispatchSession.create({
      data: {
        name: user.displayName,
        tokenHash,
        ip,
        userAgent,
        expiresAt,
      },
    }),
  ])

  const response = NextResponse.json({ name: user.displayName })
  response.cookies.set("dispatch_session", token, getDispatchSessionCookieOptions())

  console.info(`[dispatch-login] ip=${ip} result=allow name=${user.displayName}`)
  return response
}
