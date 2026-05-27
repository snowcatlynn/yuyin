import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toPlayerDTO } from "@/lib/server/player-mapper"
import { getAdminSessionCookieName, verifyAdminSessionToken, getAdminUserById } from "@/lib/server/admin-auth"
import { getRequestIP } from "@/lib/server/request-meta"

export const dynamic = 'force-dynamic'

function extractToken(cookieHeader: string | null, cookieName: string) {
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.split("=")
    .slice(1)
    .join("=")
}

// GET all players (admin only with canReadPlayers claim)
export async function GET(request: Request) {
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canReadPlayers) {
    return NextResponse.json({ error: "无权限查看打手信息" }, { status: 403 })
  }

  try {
    const players = await prisma.player.findMany({
      orderBy: { name: "asc" },
    })

    return NextResponse.json(players.map(toPlayerDTO))
  } catch (error) {
    console.error("Failed to fetch players for admin:", error)
    return NextResponse.json({ error: "获取打手列表失败" }, { status: 500 })
  }
}

// POST create a player manually (admin only with canWritePlayers claim)
export async function POST(request: Request) {
  const ip = getRequestIP(request)
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  if (!user.canWritePlayers) {
    return NextResponse.json({ error: "无权限添加打手" }, { status: 403 })
  }

  try {
    const body = await request.json()
    const name = body.name?.trim()

    if (!name) {
      return NextResponse.json({ error: "打手姓名不能为空" }, { status: 400 })
    }

    const existing = await prisma.player.findUnique({
      where: { name },
    })

    if (existing) {
      return NextResponse.json({ error: "该打手姓名已存在" }, { status: 400 })
    }

    const newPlayer = await prisma.player.create({
      data: { name },
    })

    console.info(`[players:admin-create] ip=${ip} name=${name} actor=${user.username}`)
    return NextResponse.json(toPlayerDTO(newPlayer))
  } catch (error) {
    console.error("Failed to create player by admin:", error)
    return NextResponse.json({ error: "创建打手失败" }, { status: 500 })
  }
}

// PATCH update a player (admin only with granular claims)
export async function PATCH(request: Request) {
  const ip = getRequestIP(request)
  const token = extractToken(request.headers.get("cookie"), getAdminSessionCookieName())
  const userId = verifyAdminSessionToken(token)
  if (!userId) {
    return NextResponse.json({ error: "未登录或会话已失效" }, { status: 401 })
  }

  const user = await getAdminUserById(userId)
  if (!user) {
    return NextResponse.json({ error: "用户不存在" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { id } = body

    if (!id) {
      return NextResponse.json({ error: "缺少打手ID" }, { status: 400 })
    }

    const player = await prisma.player.findUnique({
      where: { id },
    })

    if (!player) {
      return NextResponse.json({ error: "打手不存在" }, { status: 404 })
    }

    // 1. Granular permission checks for fields being modified
    const hasNameOrActive = (typeof body.name !== "undefined" && body.name?.trim() !== player.name) || 
                            (typeof body.is_active !== "undefined" && body.is_active !== player.isActive)
    const hasMargin = (typeof body.margin_paid !== "undefined" && body.margin_paid !== player.marginPaid) || 
                      (typeof body.margin_owed !== "undefined" && Number(body.margin_owed) !== Number(player.marginOwed))
    const hasRating = (typeof body.rating !== "undefined" && body.rating !== player.rating)
    const hasStatus = (typeof body.status !== "undefined" && body.status !== player.status)

    if (hasNameOrActive && !user.canWritePlayers) {
      return NextResponse.json({ error: "无权限修改打手姓名或启用状态" }, { status: 403 })
    }
    if (hasMargin && !user.canWritePlayerMargin) {
      return NextResponse.json({ error: "无权限修改打手押金/欠款信息" }, { status: 403 })
    }
    if (hasRating && !user.canWritePlayerRating) {
      return NextResponse.json({ error: "无权限修改打手等级定级" }, { status: 403 })
    }
    if (hasStatus && !user.canWritePlayerStatus) {
      return NextResponse.json({ error: "无权限修改打手客诉/异常状态" }, { status: 403 })
    }

    // 2. Build updates object
    const updates: Record<string, unknown> = {}

    if (typeof body.name === "string" && body.name.trim()) {
      const nextName = body.name.trim()
      if (nextName !== player.name) {
        // check uniqueness
        const nameTaken = await prisma.player.findUnique({ where: { name: nextName } })
        if (nameTaken) {
          return NextResponse.json({ error: "该打手姓名已存在" }, { status: 400 })
        }
        updates.name = nextName
      }
    }

    if (typeof body.margin_paid === "boolean") {
      updates.marginPaid = body.margin_paid
    }

    if (typeof body.margin_owed === "number") {
      updates.marginOwed = body.margin_owed
    }

    if (typeof body.is_active === "boolean") {
      updates.isActive = body.is_active
    }

    if (typeof body.rating === "number") {
      if (![1, 2, 3].includes(body.rating)) {
        return NextResponse.json({ error: "非法的级别等级" }, { status: 400 })
      }
      updates.rating = body.rating
    }

    if (body.status === null || [1, 2, 3, 4].includes(body.status)) {
      updates.status = body.status
    } else if (typeof body.status !== "undefined") {
      return NextResponse.json({ error: "非法的状态参数" }, { status: 400 })
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "没有变更内容" }, { status: 400 })
    }

    const updatedPlayer = await prisma.player.update({
      where: { id },
      data: updates,
    })

    console.info(`[players:admin-update] ip=${ip} id=${id} updates=${JSON.stringify(updates)} actor=${user.username}`)
    return NextResponse.json(toPlayerDTO(updatedPlayer))
  } catch (error) {
    console.error("Failed to update player:", error)
    return NextResponse.json({ error: "更新打手信息失败" }, { status: 500 })
  }
}
