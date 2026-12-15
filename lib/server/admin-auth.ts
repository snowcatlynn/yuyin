import { createHmac, timingSafeEqual } from "crypto"
import { prisma } from "@/lib/prisma"

const SESSION_COOKIE_NAME = "admin_session"
const SESSION_TTL_MS = 1000 * 60 * 60 * 12

function getSessionSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "admin-session-secret"
}

function sign(value: string) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("base64url")
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function createAdminSessionToken(userId: string) {
  const issuedAt = Date.now().toString()
  const payload = `admin.${userId}.${issuedAt}`
  const signature = sign(payload)
  return `${payload}.${signature}`
}

export function verifyAdminSessionToken(token: string | undefined | null): string | null {
  if (!token) return null

  const parts = token.split(".")
  if (parts.length !== 4) return null

  const [role, userId, issuedAt, signature] = parts
  if (role !== "admin" || !userId || !issuedAt || !signature) return null

  const expectedSignature = sign(`${role}.${userId}.${issuedAt}`)
  if (!safeEqual(signature, expectedSignature)) return null

  const age = Date.now() - Number(issuedAt)
  if (!Number.isFinite(age) || age < 0 || age > SESSION_TTL_MS) return null

  return userId
}

export async function getAdminUserById(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
  })
}

export function getAdminSessionCookieOptions() {
  return {
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  }
}

export function getAdminSessionCookieName() {
  return SESSION_COOKIE_NAME
}

export interface SetupTokenPayload {
  username: string
  displayName: string
  permissions: {
    canReadPlayers: boolean
    canWritePlayers: boolean
    canWritePlayerMargin: boolean
    canWritePlayerRating: boolean
    canWritePlayerStatus: boolean
    canReadOrders: boolean
    canWriteOrders: boolean
    canReadBills: boolean
    canWriteBills: boolean
    canReadSettlements: boolean
    canWriteSettlements: boolean
    canReadTypes: boolean
    canWriteTypes: boolean
  }
  expires: string
}

function getShanghaiTimeString(date: Date): string {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
  const parts = formatter.formatToParts(date)
  const findPart = (type: string) => parts.find((p) => p.type === type)?.value ?? "00"
  return `${findPart("year")}-${findPart("month")}-${findPart("day")} ${findPart("hour")}:${findPart(
    "minute"
  )}:${findPart("second")}`
}

export function verifySetupToken(token: string | undefined | null): SetupTokenPayload | null {
  if (!token) return null

  try {
    const parts = token.split(".")
    if (parts.length !== 2) return null

    const [payloadB64, signature] = parts
    const expectedSignature = createHmac("sha256", getSessionSecret())
      .update(payloadB64)
      .digest("hex")

    if (!safeEqual(signature, expectedSignature)) {
      return null
    }

    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf-8")
    const payload = JSON.parse(payloadJson) as SetupTokenPayload

    if (
      !payload.username ||
      !payload.displayName ||
      !payload.permissions ||
      typeof payload.expires !== "string"
    ) {
      return null
    }

    const currentShanghaiTime = getShanghaiTimeString(new Date())
    if (currentShanghaiTime > payload.expires) {
      return null
    }

    return payload
  } catch {
    return null
  }
}

