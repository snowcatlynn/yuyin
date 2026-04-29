const CDN_HEADERS = [
  "EO-Client-IP",
  "CF-Connecting-IP",
  "True-Client-IP",
  "Fastly-Client-IP",
  "ali-real-client-ip",
  "X-Azure-ClientIP",
  "X-Azure-SocketIP",
  "Forwarded",
  "X-Forwarded-For",
  "X-Original-Forwarded-For",
  "X-Real-IP",
  "X-Client-IP",
  "X-Cluster-Client-IP",
  "X-Varnish-Client-IP",
  "X-Forwarded",
  "Forwarded-For",
  "HTTP_X_FORWARDED_FOR",
  "HTTP_CLIENT_IP",
  "WL-Proxy-Client-IP",
  "Proxy-Client-IP",
] as const

export function getClientIPFromHeaders(input: Headers | ReadonlyHeaders): string {
  for (const header of CDN_HEADERS) {
    const value = input.get(header)
    if (!value) continue

    for (const candidate of value.split(",")) {
      const ip = candidate.trim()
      if (ip) return ip
    }
  }

  return input.get("x-forwarded-for")?.split(",")[0]?.trim() || input.get("x-real-ip") || "unknown"
}

export function getRequestIP(request: Request): string {
  return getClientIPFromHeaders(request.headers)
}


export interface ReadonlyHeaders {
  get(name: string): string | null
}

