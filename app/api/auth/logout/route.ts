import { NextResponse } from "next/server"
import { cookies, headers } from "next/headers"

import { isPanelHost, SESSION_COOKIE } from "@/lib/panel"
import { destroySession } from "@/lib/server/auth"

export const runtime = "nodejs"

export async function POST() {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value

  if (token) {
    destroySession(token)
  }

  const requestHeaders = await headers()
  const redirectTo = isPanelHost(requestHeaders.get("host"))
    ? "/login"
    : "/panel/login"

  const response = NextResponse.json({ ok: true, redirectTo })
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    path: "/",
    maxAge: 0,
  })

  return response
}
