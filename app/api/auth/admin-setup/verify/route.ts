import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { verifySetupToken } from "@/lib/server/admin-auth"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const token = searchParams.get("token")

  if (!token) {
    return NextResponse.json(
      { valid: false, error: "缺少验证 Token" },
      { status: 400 }
    )
  }

  // 1. Verify token cryptographic signature and expiration
  const payload = verifySetupToken(token)
  if (!payload) {
    return NextResponse.json(
      { valid: false, error: "Token 无效或已过期" },
      { status: 400 }
    )
  }

  // 2. Check if a user with this username already exists
  const existingUser = await prisma.user.findUnique({
    where: { username: payload.username },
  })
  if (existingUser) {
    return NextResponse.json(
      { valid: false, error: `用户 "${payload.username}" 已存在` },
      { status: 400 }
    )
  }

  return NextResponse.json({ valid: true, payload })
}
