import { NextResponse } from "next/server"
import {
  createAdminSessionToken,
  getAdminSessionCookieName,
  getAdminSessionCookieOptions,
  verifyAdminPassword,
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

  if (!verifyAdminPassword(password)) {
    return NextResponse.json({ error: "密码错误" }, { status: 401 })
  }

  const token = createAdminSessionToken()
  const response = NextResponse.json({ ok: true })
  response.cookies.set(getAdminSessionCookieName(), token, getAdminSessionCookieOptions())

  return response
}
