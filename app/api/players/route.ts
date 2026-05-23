import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get("q")?.trim() ?? ""

    const players = await prisma.player.findMany({
      where: {
        isActive: true,
        ...(query
          ? {
              name: {
                contains: query,
                mode: "insensitive",
              },
            }
          : {}),
      },
      select: { name: true },
      orderBy: { name: "asc" },
      take: query ? 10 : undefined,
    })

    return NextResponse.json(players.map((player) => player.name))
  } catch (error) {
    console.error("Failed to fetch players:", error)
    return NextResponse.json({ error: "Failed to fetch players" }, { status: 500 })
  }
}
