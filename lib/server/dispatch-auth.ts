import { createHash, randomBytes } from "crypto"

const SESSION_COOKIE_NAME = "dispatch_session"
// 1 day
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000

export function createDispatchSessionToken(name: string) {
  return `${name}.${randomBytes(32).toString("base64url")}`
}

export function hashDispatchSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function getDispatchSessionCookieOptions() {
  return {
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  }
}

export function getDispatchSessionCookieName() {
  return SESSION_COOKIE_NAME
}

