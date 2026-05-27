import { NextResponse } from "next/server"
import {
  getAdminSessionCookieName,
  getAdminSessionCookieOptions,
  verifyAdminSessionToken,
  getAdminUserById,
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

  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    console.info(`[admin-session] ip=${ip} result=deny`)
    return NextResponse.json({ error: "未登录" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    console.info(`[admin-session] ip=${ip} result=deny_user_not_found`)
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  console.info(`[admin-session] ip=${ip} username=${user.username} result=allow`)

  return NextResponse.json({
    ok: true,
    user: {
      username: user.username,
      displayName: user.displayName,
      permissions: {
        canReadPlayers: user.canReadPlayers,
        canWritePlayers: user.canWritePlayers,
        canWritePlayerMargin: user.canWritePlayerMargin,
        canWritePlayerRating: user.canWritePlayerRating,
        canWritePlayerStatus: user.canWritePlayerStatus,
        canReadOrders: user.canReadOrders,
        canWriteOrders: user.canWriteOrders,
        canReadBills: user.canReadBills,
        canWriteBills: user.canWriteBills,
        canReadSettlements: user.canReadSettlements,
        canWriteSettlements: user.canWriteSettlements,
        canReadTypes: user.canReadTypes,
        canWriteTypes: user.canWriteTypes,
      }
    }
  })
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
