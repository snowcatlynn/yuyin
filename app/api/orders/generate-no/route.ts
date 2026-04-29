import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

async function generateOrderNo() {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")

  const count = await prisma.order.count({
    where: {
      orderNo: {
        startsWith: dateStr,
      },
    },
  })

  const nextNum = String(count + 1).padStart(3, "0")
  return `${dateStr}${nextNum}`
}

export async function GET() {
  try {
    const orderNo = await generateOrderNo()
    return NextResponse.json({ orderNo })
  } catch (error) {
    console.error("Failed to generate order number:", error)
    return NextResponse.json({ error: "Failed to generate order number" }, { status: 500 })
  }
}

export async function POST() {
  try {
    const orderNo = await generateOrderNo()
    return NextResponse.json({ orderNo })
  } catch (error) {
    console.error("Failed to generate order number:", error)
    return NextResponse.json({ error: "Failed to generate order number" }, { status: 500 })
  }
}

