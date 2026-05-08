import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  getDispatchSessionCookieName,
  getDispatchSessionCookieOptions,
  hashDispatchSessionToken,
} from "@/lib/server/dispatch-auth"

import { getRequestIP } from "@/lib/server/request-meta"
const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const ip = getRequestIP(request)
  const token = request.headers.get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${getDispatchSessionCookieName()}=`))
    ?.split("=")
    .slice(1)
    .join("=")

  const session = token
    ? await prisma.dispatchSession.findFirst({
        where: {
          tokenHash: hashDispatchSessionToken(token),
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      })
    : null
  const name = session?.name

  console.info(`[dispatch-session] ip=${ip} result=${name ? "allow" : "deny"}`)

  if (!name) {
    return NextResponse.json({ error: "未登录" }, { status: 401 })
  }

  return NextResponse.json({ name })
}

export async function DELETE(request: Request) {
  const ip = getRequestIP(request)
  const token = request.headers.get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${getDispatchSessionCookieName()}=`))
    ?.split("=")
    .slice(1)
    .join("=")

  if (token) {
    await prisma.dispatchSession.updateMany({
      where: { tokenHash: hashDispatchSessionToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  console.info(`[dispatch-session] ip=${ip} result=revoke`)

  const response = NextResponse.json({ ok: true })
  response.cookies.set(getDispatchSessionCookieName(), "", {
    ...getDispatchSessionCookieOptions(),
    maxAge: 0,
  })
  return response
}

