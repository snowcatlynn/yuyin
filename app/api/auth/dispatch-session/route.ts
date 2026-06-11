import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  getDispatchSessionCookieName,
  getDispatchSessionCookieOptions,
  hashDispatchSessionToken,
} from "@/lib/server/dispatch-auth"

import { getRequestIP } from "@/lib/server/request-meta"
export const dynamic = 'force-dynamic'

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

  if (!session) {
    console.info(`[dispatch-session] ip=${ip} result=deny`)
    return NextResponse.json({ error: "未登录" }, { status: 401 })
  }

  // Lookup the user in database to get their display name
  const user = await prisma.user.findUnique({
    where: { username: session.name }
  })

  const name = user ? user.displayName : session.name

  console.info(`[dispatch-session] ip=${ip} result=allow username=${session.name} displayName=${name}`)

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

