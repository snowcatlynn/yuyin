import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderTypeDTO } from "@/lib/server/order-type-mapper"

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const orderTypes = await prisma.orderType.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    })

    return NextResponse.json(orderTypes.map(toOrderTypeDTO))
  } catch (error) {
    console.error("Failed to fetch order types:", error)
    return NextResponse.json({ error: "Failed to fetch order types" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { name?: string }
    const name = body.name?.trim()

    if (!name) {
      return NextResponse.json({ error: "Invalid order type name" }, { status: 400 })
    }

    const existing = await prisma.orderType.findFirst({ where: { name } })
    if (existing) {
      return NextResponse.json({ error: "Order type already exists" }, { status: 409 })
    }

    const lastType = await prisma.orderType.findFirst({
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    })

    const created = await prisma.orderType.create({
      data: {
        code: `custom-${crypto.randomUUID()}`,
        name,
        isSystem: false,
        enabled: true,
        sortOrder: (lastType?.sortOrder ?? 0) + 1,
      },
    })

    return NextResponse.json(toOrderTypeDTO(created), { status: 201 })
  } catch (error) {
    console.error("Failed to create order type:", error)
    return NextResponse.json({ error: "Failed to create order type" }, { status: 500 })
  }
}

