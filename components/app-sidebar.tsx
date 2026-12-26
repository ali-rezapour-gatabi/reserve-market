"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  ContactRound,
  Globe,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";

import { useSession } from "@/components/session-provider";
import { normalizePanelPathname } from "@/lib/panel";
import { cn } from "@/lib/utils";
import logo from "@/public/logo.png";

const NAV_ITEMS = [
  {
    href: "/",
    label: "داشبورد",
    icon: CalendarClock,
  },
  {
    href: "/services",
    label: "سرویس‌ها",
    icon: Sparkles,
  },
  {
    href: "/customers",
    label: "مشتریان",
    icon: ContactRound,
  },
  {
    href: "/therapists",
    label: "متخصص‌ها",
    icon: Users,
  },
  {
    href: "/page-settings",
    label: "مدیریت صفحه",
    icon: Globe,
  },
  {
    href: "/account",
    label: "حساب کاربری",
    icon: UserRound,
  },
];

const ADMIN_ONLY = new Set(["/therapists", "/page-settings"]);

export function AppSidebar({
  className,
  basePath = "",
}: {
  className?: string;
  basePath?: string;
}) {
  const pathname = normalizePanelPathname(usePathname());
  const session = useSession();
  const items = NAV_ITEMS.filter(
    (item) => !ADMIN_ONLY.has(item.href) || session.role === "admin",
  );

  return (
    <aside
      className={cn(
        "hidden shrink-0 border-e border-border bg-card px-3 py-4 lg:block",
        className,
      )}
    >
      <div className="mb-3 flex items-center gap-3 border-b border-border px-2 pb-4 pt-2">
        <Image
          src={logo}
          alt="لوگوی اطلس ماساژ"
          width={48}
          height={48}
          priority
          className="size-10 shrink-0 object-contain"
        />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold tracking-tight">
            اطلس ماساژ
          </h2>
          <p className="mt-1 text-[10px] text-muted-foreground">
            {session.role === "admin" ? "پنل مدیریت مرکز" : "پنل متخصص"}
          </p>
        </div>
      </div>

      <nav aria-label="منوی اصلی" className="flex flex-col gap-1">
        {items.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          const href =
            item.href === "/" ? basePath || "/" : `${basePath}${item.href}`;

          return (
            <Link
              key={item.href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors outline-none",
                "focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              )}
            >
              <Icon className="size-4.5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
