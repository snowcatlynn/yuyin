import { NextResponse } from "next/server"
import {
  getDispatchSessionCookieName,
  verifyDispatchSessionToken,
} from "@/lib/server/dispatch-auth"
import { getRequestIP } from "@/lib/server/request-meta"

export async function GET(request: Request) {
  const ip = getRequestIP(request)
  const token = request.headers.get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${getDispatchSessionCookieName()}=`))
    ?.split("=")
    .slice(1)
    .join("=")

  const name = verifyDispatchSessionToken(token)

  console.info(`[dispatch-session] ip=${ip} result=${name ? "allow" : "deny"}`)

  if (!name) {
    return NextResponse.json({ error: "未登录" }, { status: 401 })
  }

  return NextResponse.json({ name })
}
