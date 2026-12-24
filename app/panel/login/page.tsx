import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { LoginForm } from "@/components/login-form"
import { isPanelHost, mainOrigin } from "@/lib/panel"
import { getSession } from "@/lib/server/auth"

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")
  const panel = isPanelHost(host)

  return {
    title: "ورود به پنل | اطلس ماساژ",
    description: "ورود امن به پنل مدیریت اطلس ماساژ",
    ...(panel
      ? {
          applicationName: "Atlas Panel",
          manifest: "/manifest.webmanifest",
          appleWebApp: {
            capable: true,
            statusBarStyle: "default",
            title: "Atlas Panel",
          },
          icons: {
            apple: "/icons/apple-touch-icon.png",
          },
        }
      : {}),
  }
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

  return (
    <LoginForm mainUrl={mainOrigin(host, protocol)} canInstall={panel} />
  )
}
