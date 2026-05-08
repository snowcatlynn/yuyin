import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { toOrderTypeDTO } from "@/lib/server/order-type-mapper"

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const body = (await request.json()) as { name?: string; enabled?: boolean }
    const { id } = await context.params

    const orderType = await prisma.orderType.findUnique({ where: { id } })
    if (!orderType) {
      return NextResponse.json({ error: "Order type not found" }, { status: 404 })
    }

    if (orderType.isSystem) {
      return NextResponse.json({ error: "System order types cannot be edited" }, { status: 403 })
    }

    const updates: { name?: string; enabled?: boolean } = {}

    if (typeof body.name === "string") {
      const name = body.name.trim()
      if (!name) {
        return NextResponse.json({ error: "Invalid order type name" }, { status: 400 })
      }

      const duplicate = await prisma.orderType.findFirst({
        where: { name, NOT: { id } },
      })

      if (duplicate) {
        return NextResponse.json({ error: "Order type already exists" }, { status: 409 })
      }

      updates.name = name
    }

    if (typeof body.enabled === "boolean") {
      updates.enabled = body.enabled
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No changes provided" }, { status: 400 })
    }

    const updated = await prisma.orderType.update({
      where: { id },
      data: updates,
    })

    return NextResponse.json(toOrderTypeDTO(updated))
  } catch (error) {
    console.error("Failed to update order type:", error)
    return NextResponse.json({ error: "Failed to update order type" }, { status: 500 })
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const orderType = await prisma.orderType.findUnique({ where: { id } })

    if (!orderType) {
      return NextResponse.json({ error: "Order type not found" }, { status: 404 })
    }

    if (orderType.isSystem) {
      return NextResponse.json({ error: "System order types cannot be deleted" }, { status: 403 })
    }

    const updated = await prisma.orderType.update({
      where: { id },
      data: { enabled: false },
    })

    return NextResponse.json(toOrderTypeDTO(updated))
  } catch (error) {
    console.error("Failed to delete order type:", error)
    return NextResponse.json({ error: "Failed to delete order type" }, { status: 500 })
  }
}

