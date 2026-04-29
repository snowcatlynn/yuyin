import { createHmac, timingSafeEqual } from "crypto"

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

export function verifyAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD || ""
  return Boolean(expected) && password === expected
}

export function createAdminSessionToken() {
  const issuedAt = Date.now().toString()
  const payload = `admin.${issuedAt}`
  const signature = sign(payload)
  return `${payload}.${signature}`
}

export function verifyAdminSessionToken(token: string | undefined | null): boolean {
  if (!token) return false

  const parts = token.split(".")
  if (parts.length !== 3) return false

  const [role, issuedAt, signature] = parts
  if (role !== "admin" || !issuedAt || !signature) return false

  const expectedSignature = sign(`${role}.${issuedAt}`)
  if (!safeEqual(signature, expectedSignature)) return false

  const age = Date.now() - Number(issuedAt)
  if (!Number.isFinite(age) || age < 0 || age > SESSION_TTL_MS) return false

  return true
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

