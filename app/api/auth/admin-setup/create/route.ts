import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  createAdminSessionToken,
  getAdminSessionCookieName,
  getAdminSessionCookieOptions,
  verifySetupToken,
} from "@/lib/server/admin-auth"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const payload = (await request.json().catch(() => ({}))) as {
      token?: string
      username?: string
      displayName?: string
      passcode?: string
    }

    const token = payload.token ?? ""
    const passcode = payload.passcode?.trim() ?? ""

    if (!token || !passcode) {
      return NextResponse.json({ error: "安全 Token 和密码为必填项" }, { status: 400 })
    }

    // 1. Verify token cryptographic signature and expiration
    const tokenPayload = verifySetupToken(token)
    if (!tokenPayload) {
      return NextResponse.json({ error: "Token 无效或已过期" }, { status: 400 })
    }

    const { username, displayName, permissions } = tokenPayload

    // 2. Check if a user with this username already exists
    const existingUser = await prisma.user.findUnique({
      where: { username },
    })
    if (existingUser) {
      return NextResponse.json({ error: `用户 "${username}" 已存在` }, { status: 400 })
    }

    // 3. Check if passcode is already used by someone else
    const existingPasscode = await prisma.user.findUnique({
      where: { passcode },
    })
    if (existingPasscode) {
      return NextResponse.json(
        { error: "该密码/通行码已被其他用户占用，请设置不同的密码" },
        { status: 400 }
      )
    }

    // 4. Create the user with custom credentials and permissions from token
    const user = await prisma.user.create({
      data: {
        username,
        displayName,
        passcode,
        canReadPlayers: permissions.canReadPlayers,
        canWritePlayers: permissions.canWritePlayers,
        canWritePlayerMargin: permissions.canWritePlayerMargin,
        canWritePlayerRating: permissions.canWritePlayerRating,
        canWritePlayerStatus: permissions.canWritePlayerStatus,
        canReadOrders: permissions.canReadOrders,
        canWriteOrders: permissions.canWriteOrders,
        canReadBills: permissions.canReadBills,
        canWriteBills: permissions.canWriteBills,
        canReadSettlements: permissions.canReadSettlements,
        canWriteSettlements: permissions.canWriteSettlements,
        canReadTypes: permissions.canReadTypes,
        canWriteTypes: permissions.canWriteTypes,
      },
    })

    // 4. Create admin session token and set cookie to log them in
    const sessionToken = createAdminSessionToken(user.id)
    const response = NextResponse.json({ ok: true })
    response.cookies.set(
      getAdminSessionCookieName(),
      sessionToken,
      getAdminSessionCookieOptions()
    )

    return response
  } catch (error: any) {
    console.error("Admin setup error:", error)
    return NextResponse.json(
      { error: error?.message || "创建管理员失败" },
      { status: 500 }
    )
  }
}
