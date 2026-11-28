import Link from "next/link"
import { Phone } from "lucide-react"

import { InstagramIcon } from "@/components/instagram-icon"
import { buttonVariants } from "@/components/ui/button"
import { site } from "@/lib/site"

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between gap-3 px-4">
        <Link href="#home" className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <span className="text-base font-bold">ا</span>
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-semibold leading-tight">
              {site.name}
            </span>
            <span className="text-[9px] tracking-[0.18em] text-muted-foreground">
              {site.englishName}
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <a
            href={site.instagramUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="اینستاگرام اطلس ماساژ"
            className="flex size-9 items-center justify-center rounded-xl border border-border bg-card text-foreground"
          >
            <InstagramIcon className="size-4" />
          </a>
          <a
            href={site.phoneHref}
            className={buttonVariants({
              size: "sm",
              className: "h-9 rounded-xl px-3",
            })}
          >
            <Phone className="size-3.5" />
            رزرو
          </a>
        </div>
      </div>
    </header>
  )
}
