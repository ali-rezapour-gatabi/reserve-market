import Image from "next/image";
import Link from "next/link";
import { MapPin, Phone } from "lucide-react";

import { InstagramIcon } from "@/components/instagram-icon";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";
import logo from "@/public/logo.png";

export function LandingHeader({
  phoneHref,
  mapUrl,
  instagramUrl,
}: {
  phoneHref: string;
  mapUrl: string;
  instagramUrl: string;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between gap-3 px-4">
        <Link href="#home" className="flex items-center gap-2.5">
          <Image
            src={logo}
            alt=""
            width={48}
            height={48}
            priority
            className="size-10 shrink-0 object-contain"
          />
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
            href={mapUrl}
            target="_blank"
            rel="noreferrer"
            className="flex size-9 items-center justify-center rounded-xl border border-border bg-card text-foreground"
          >
            <MapPin className="size-4" />
          </a>

          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="اینستاگرام اطلس ماساژ"
            className="flex size-9 items-center justify-center rounded-xl border border-border bg-card text-foreground"
          >
            <InstagramIcon className="size-4" />
          </a>
          <a
            href={phoneHref}
            className={buttonVariants({
              className: "h-9 rounded-xl px-4",
            })}
          >
            <Phone className="size-3.5" />
            رزرو
          </a>
        </div>
      </div>
    </header>
  );
}
