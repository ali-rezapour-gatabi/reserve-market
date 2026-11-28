import type { Metadata } from "next"

import "./globals.css"
import { DirectionProvider } from "@/components/ui/direction"
import { ToastProvider } from "@/components/ui/toast"

export const metadata: Metadata = {
  title: "اطلس ماساژ | آرامش، تخصص و تجربه‌ای متفاوت",
  description:
    "مرکز تخصصی ماساژ در تهران؛ ماساژ درمانی، آرامش‌بخش و ورزشی با متخصص‌های حرفه‌ای.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased">
      <body className="min-h-full">
        <DirectionProvider direction="rtl">
          <ToastProvider>{children}</ToastProvider>
        </DirectionProvider>
      </body>
    </html>
  )
}
