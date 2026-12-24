import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

import {
  isPanelHost,
  isPanelLoginPath,
  PANEL_PATH,
  panelOrigin,
  SESSION_COOKIE,
  toPanelInternalPath,
} from "@/lib/panel"
import { checkRequestRateLimit } from "@/lib/server/rate-limit"

function clientIp(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")

  if (forwarded) {
    return forwarded.split(",")[0].trim()
  }

  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "local"
  )
}

function rateLimited(pathname: string, retryAfter: number) {
  const headers = {
    "Retry-After": String(retryAfter),
    "Cache-Control": "no-store",
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید." },
      { status: 429, headers }
    )
  }

  return new NextResponse(
    `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>محدودیت درخواست</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f7f5;color:#1f3a32;font-family:system-ui,sans-serif"><main style="max-width:28rem;margin:1rem;padding:2rem;border:1px solid #d8e3de;border-radius:1rem;background:#fff;text-align:center"><h1 style="margin:0;font-size:1.25rem">تعداد درخواست‌ها زیاد است</h1><p style="margin:.75rem 0 0;line-height:1.9;color:#5b6f67">برای حفظ امنیت و پایداری سایت، دسترسی شما موقتاً محدود شده است. لطفاً ${retryAfter} ثانیه دیگر دوباره تلاش کنید.</p></main></body></html>`,
    {
      status: 429,
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    }
  )
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const host = request.headers.get("host")
  const ip = clientIp(request)
  const protocol =
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ??
    request.nextUrl.protocol.replace(":", "")

  const general = checkRequestRateLimit(`global:${ip}`, 300, 60_000)

  if (!general.allowed) {
    return rateLimited(pathname, general.retryAfter)
  }

  if (pathname === "/api/auth/login") {
    const login = checkRequestRateLimit(
      `login-request:${ip}`,
      30,
      5 * 60_000
    )

    if (!login.allowed) {
      return rateLimited(pathname, login.retryAfter)
    }
  }

  if (pathname === "/api/auth/password") {
    const password = checkRequestRateLimit(
      `password-request:${ip}`,
      10,
      10 * 60_000
    )

    if (!password.allowed) {
      return rateLimited(pathname, password.retryAfter)
    }
  }

  if (pathname.startsWith("/api/rpc")) {
    const rpc = checkRequestRateLimit(`rpc:${ip}`, 180, 60_000)

    if (!rpc.allowed) {
      return rateLimited(pathname, rpc.retryAfter)
    }
  }

  if (pathname === "/manifest.webmanifest") {
    return NextResponse.next()
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.next()
  }

  if (isPanelHost(host)) {
    const login = isPanelLoginPath(pathname)

    if (!login && !request.cookies.get(SESSION_COOKIE)?.value) {
      const url = request.nextUrl.clone()
      url.pathname = "/login"
      url.search = ""
      return NextResponse.redirect(url)
    }

    const url = request.nextUrl.clone()
    url.pathname = toPanelInternalPath(pathname)
    return NextResponse.rewrite(url)
  }

  if (
    process.env.PANEL_URL?.trim() &&
    (pathname === PANEL_PATH || pathname.startsWith(`${PANEL_PATH}/`))
  ) {
    const origin = panelOrigin(host, protocol)

    if (origin) {
      const url = new URL(origin)
      url.pathname =
        pathname === PANEL_PATH ? "/" : pathname.slice(PANEL_PATH.length)
      url.search = search
      return NextResponse.redirect(url)
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/((?!_next|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|ttf|woff|woff2)$).*)",
  ],
}
