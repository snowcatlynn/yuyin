import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { randomInt } from "crypto"

export const dynamic = 'force-dynamic'

const LOWER = "abcdefghijklmnopqrstuvwxyz"
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const DIGITS = "0123456789"
const ALL = `${LOWER}${UPPER}${DIGITS}`

function randomFrom(chars: string) {
  return chars[randomInt(0, chars.length)]
}

function shuffle(values: string[]) {
  for (let i = values.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1)
    ;[values[i], values[j]] = [values[j], values[i]]
  }
  return values
}

function generateRandomOrderNo() {
  const length = 6 + randomInt(0, 2)
  const chars = [randomFrom(LOWER), randomFrom(UPPER), randomFrom(DIGITS)]
  while (chars.length < length) {
    chars.push(randomFrom(ALL))
  }
  return shuffle(chars).join("")
}

async function generateOrderNo() {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = generateRandomOrderNo()
    const exists = await prisma.order.findUnique({
      where: { orderNo: candidate },
      select: { id: true },
    })
    if (!exists) return candidate
  }

  throw new Error("Failed to generate unique order number")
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
