"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  CalendarClock,
  ContactRound,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react"

import { useSession } from "@/components/session-provider"
import { normalizePanelPathname } from "@/lib/panel"
import { cn } from "@/lib/utils"

const ITEMS = [
  { href: "/", label: "داشبورد", icon: CalendarClock },
  { href: "/services", label: "سرویس‌ها", icon: Sparkles },
  { href: "/customers", label: "مشتریان", icon: ContactRound },
  { href: "/therapists", label: "متخصص‌ها", icon: Users },
  { href: "/account", label: "حساب", icon: UserRound },
]

export function PanelBottomNav({ basePath = "" }: { basePath?: string }) {
  const pathname = normalizePanelPathname(usePathname())
  const session = useSession()
  const items = ITEMS.filter(
    (item) => item.href !== "/therapists" || session.role === "admin"
  )

  return (
    <nav
      aria-label="منوی پنل"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[max(0.4rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden"
    >
      <div
        className="mx-auto grid max-w-lg px-1.5 pt-1.5"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href)
          const href =
            item.href === "/" ? basePath || "/" : `${basePath}${item.href}`

          return (
            <Link
              key={item.href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl py-1.5 transition-colors",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span className="text-[9px] font-medium">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
