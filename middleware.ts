import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getClientIPFromHeaders } from "@/lib/server/request-meta"

export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const ip = getClientIPFromHeaders(request.headers)
    console.info(`[request] ip=${ip} method=${request.method} path=${request.nextUrl.pathname}`)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/api/:path*"],
}
