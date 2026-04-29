import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get("q")?.trim() ?? ""

    const orders = await prisma.order.findMany({
      where: query
        ? {
            boss: {
              contains: query,
              mode: "insensitive",
            },
          }
        : undefined,
      select: { boss: true },
      distinct: ["boss"],
      orderBy: { boss: "asc" },
      take: query ? 10 : undefined,
    })

    return NextResponse.json(orders.map((order) => order.boss))
  } catch (error) {
    console.error("Failed to fetch bosses:", error)
    return NextResponse.json({ error: "Failed to fetch bosses" }, { status: 500 })
  }
}

