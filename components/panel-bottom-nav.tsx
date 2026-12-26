"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  CalendarClock,
  ContactRound,
  Globe,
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
  { href: "/page-settings", label: "صفحه", icon: Globe },
  { href: "/account", label: "حساب", icon: UserRound },
]

const ADMIN_ONLY = new Set(["/therapists", "/page-settings"])

export function PanelBottomNav({ basePath = "" }: { basePath?: string }) {
  const pathname = normalizePanelPathname(usePathname())
  const session = useSession()
  const items = ITEMS.filter(
    (item) => !ADMIN_ONLY.has(item.href) || session.role === "admin"
  )

  return (
    <nav
      aria-label="منوی پنل"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden"
    >
      <div
        className="mx-auto grid max-w-lg gap-0.5 px-2 pt-1.5"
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
                "flex min-h-13 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors active:bg-muted/80",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate text-[11px] font-medium leading-none">
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
