import { createHash, randomBytes } from "crypto"

export interface DispatchAccount {
  name: string
  password: string
}

const ACCOUNT_SEPARATORS = /[,;\n]/
const SESSION_COOKIE_NAME = "dispatch_session"
// 1 day
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000

export function parseDispatchAccounts(raw: string | undefined): DispatchAccount[] {
  if (!raw) return []

  return raw
    .split(ACCOUNT_SEPARATORS)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const index = entry.indexOf(":")
      if (index <= 0) return null

      const name = entry.slice(0, index).trim()
      const password = entry.slice(index + 1).trim()
      if (!name || !password) return null

      return { name, password }
    })
    .filter((account): account is DispatchAccount => account !== null)
}

export function verifyDispatchCredentials(password: string): DispatchAccount | null {
  const accounts = parseDispatchAccounts(process.env.DISPATCH_ACCOUNTS)
  return accounts.find((account) => account.password === password) ?? null
}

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

