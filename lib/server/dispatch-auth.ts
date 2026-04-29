import { createHmac, timingSafeEqual } from "crypto"

export interface DispatchAccount {
  name: string
  password: string
}

const ACCOUNT_SEPARATORS = /[,;\n]/
const SESSION_COOKIE_NAME = "dispatch_session"
const SESSION_TTL_MS = 1000 * 60 * 60 * 12

function getSessionSecret() {
  return process.env.DISPATCH_SESSION_SECRET || process.env.DISPATCH_ACCOUNTS || "dispatch-session-secret"
}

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

function sign(value: string) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("base64url")
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export function createDispatchSessionToken(name: string) {
  const issuedAt = Date.now().toString()
  const payload = `${name}.${issuedAt}`
  const signature = sign(payload)
  return `${payload}.${signature}`
}

export function verifyDispatchSessionToken(token: string | undefined | null): string | null {
  if (!token) return null

  const parts = token.split(".")
  if (parts.length !== 3) return null

  const [name, issuedAt, signature] = parts
  if (!name || !issuedAt || !signature) return null

  const expectedSignature = sign(`${name}.${issuedAt}`)
  if (!safeEqual(signature, expectedSignature)) return null

  const age = Date.now() - Number(issuedAt)
  if (!Number.isFinite(age) || age < 0 || age > SESSION_TTL_MS) return null

  return name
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

