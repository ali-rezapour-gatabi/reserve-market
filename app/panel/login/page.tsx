import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { LoginForm } from "@/components/login-form"
import { isPanelHost, mainOrigin } from "@/lib/panel"
import { getSession } from "@/lib/server/auth"

export const metadata = {
  title: "ورود به پنل | اطلس ماساژ",
  description: "ورود امن به پنل مدیریت اطلس ماساژ",
}

export default async function LoginPage() {
  const session = await getSession()
  const requestHeaders = await headers()
  const host = requestHeaders.get("host")
  const panel = isPanelHost(host)

  if (session) {
    redirect(panel ? "/" : "/panel")
  }

  const protocol =
    requestHeaders.get("x-forwarded-proto")?.split(",")[0].trim() ?? "http"

  return <LoginForm mainUrl={mainOrigin(host, protocol)} />
}
