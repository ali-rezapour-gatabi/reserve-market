import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import Header from "@/components/header"
import { AppSidebar } from "@/components/app-sidebar"
import { PanelBottomNav } from "@/components/panel-bottom-nav"
import { SessionProvider } from "@/components/session-provider"
import { isPanelHost, panelBasePath } from "@/lib/panel"
import { getSession } from "@/lib/server/auth"

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host")
  const panel = isPanelHost(host)

  return {
    title: "پنل مدیریت | اطلس ماساژ",
    description: "مدیریت نوبت‌ها، مشتریان، خدمات و متخصص‌های اطلس ماساژ",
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

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const session = await getSession()
  const host = (await headers()).get("host")
  const basePath = panelBasePath(host)
  const canInstall = isPanelHost(host)

  if (!session) {
    redirect(`${basePath}/login`)
  }

  return (
    <SessionProvider session={session}>
      <main className="min-h-dvh overflow-x-clip bg-muted/40">
        <div className="mx-auto flex min-h-dvh flex-col lg:flex-row">
          <AppSidebar
            basePath={basePath}
            className="lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:rounded-none lg:border-y-0 lg:border-s-0 lg:border-e lg:bg-card lg:p-4 xl:w-72"
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <Header
              user={session}
              loginPath={`${basePath}/login`}
              canInstall={canInstall}
            />
            <div className="w-full flex-1 px-3 py-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 sm:pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:py-8 lg:pb-8">
              <div className="mx-auto w-full min-w-0 max-w-[1600px]">{children}</div>
            </div>
          </div>
        </div>

        <PanelBottomNav basePath={basePath} />
      </main>
    </SessionProvider>
  )
}
