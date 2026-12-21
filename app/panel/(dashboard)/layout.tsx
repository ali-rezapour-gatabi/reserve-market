import { headers } from "next/headers"
import { redirect } from "next/navigation"

import Header from "@/components/header"
import { AppSidebar } from "@/components/app-sidebar"
import { PanelBottomNav } from "@/components/panel-bottom-nav"
import { SessionProvider } from "@/components/session-provider"
import { panelBasePath } from "@/lib/panel"
import { getSession } from "@/lib/server/auth"

export const metadata = {
  title: "پنل مدیریت | اطلس ماساژ",
  description: "مدیریت نوبت‌ها، مشتریان، خدمات و متخصص‌های اطلس ماساژ",
}

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const session = await getSession()
  const host = (await headers()).get("host")
  const basePath = panelBasePath(host)

  if (!session) {
    redirect(`${basePath}/login`)
  }

  return (
    <SessionProvider session={session}>
      <main className="min-h-screen bg-muted/40">
        <div className="mx-auto flex min-h-screen flex-col lg:flex-row">
          <AppSidebar
            basePath={basePath}
            className="lg:sticky lg:top-0 lg:h-screen lg:w-74 lg:shrink-0 lg:rounded-none lg:border-y-0 lg:border-s-0 lg:border-e lg:bg-card lg:p-4"
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <Header user={session} loginPath={`${basePath}/login`} />
            <div className="w-full flex-1 px-4 py-5 pb-28 sm:px-6 sm:py-7 sm:pb-28 lg:px-8 lg:py-8 lg:pb-8">
              <div className="mx-auto w-full max-w-[1600px]">{children}</div>
            </div>
          </div>
        </div>

        <PanelBottomNav basePath={basePath} />
      </main>
    </SessionProvider>
  )
}
