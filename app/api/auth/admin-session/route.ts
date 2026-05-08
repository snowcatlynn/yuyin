import { NextResponse } from "next/server"
import {
  getAdminSessionCookieName,
  getAdminSessionCookieOptions,
  verifyAdminSessionToken,
} from "@/lib/server/admin-auth"
import { getRequestIP } from "@/lib/server/request-meta"

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const ip = getRequestIP(request)
  const token = request.headers.get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${getAdminSessionCookieName()}=`))
    ?.split("=")
    .slice(1)
    .join("=")

  const ok = verifyAdminSessionToken(token)

  console.info(`[admin-session] ip=${ip} result=${ok ? "allow" : "deny"}`)

  if (!ok) {
    return NextResponse.json({ error: "未登录" }, { status: 401 })
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const ip = getRequestIP(request)
  console.info(`[admin-session] ip=${ip} result=revoke`)

  const response = NextResponse.json({ ok: true })
  response.cookies.set(getAdminSessionCookieName(), "", {
    ...getAdminSessionCookieOptions(),
    maxAge: 0,
  })
  return response
}

