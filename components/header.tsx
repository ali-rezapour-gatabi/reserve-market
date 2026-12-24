"use client";

import Image from "next/image";
import React, { useState } from "react";
import {
  CalendarDays,
  LoaderCircle,
  LogOut,
  UserRound,
} from "lucide-react";

import { PWAInstallButton } from "@/components/install-pwa";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatNumericDate, toFaDigits } from "@/lib/jalali";
import { weekdayName } from "@/lib/schedule";
import { useLocalDay } from "@/lib/use-local-day";
import logo from "@/public/logo.png";

type HeaderUser = {
  full_name: string;
  phone: string;
};

const Header: React.FC<{
  user: HeaderUser;
  loginPath: string;
  canInstall?: boolean;
}> = ({ user, loginPath, canInstall = false }) => {
  const today = useLocalDay();
  const persianDate = `${weekdayName(today)}، ${formatNumericDate(today)}`;
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const payload = (await response.json().catch(() => null)) as {
        redirectTo?: string;
      } | null;

      window.location.assign(payload?.redirectTo ?? loginPath);
    } catch {
      setLoading(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="flex min-h-14 items-center justify-between gap-2 px-3 sm:min-h-16 sm:gap-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <Image
            src={logo}
            alt=""
            width={40}
            height={40}
            className="size-9 shrink-0 object-contain"
          />
          <span className="truncate font-semibold text-foreground sm:font-medium">
            اطلس ماساژ
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            /
          </span>
          <span className="hidden truncate sm:inline">
            مدیریت هوشمند مرکز شما
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3" dir="rtl">
          <div className="hidden items-center gap-2 text-xs text-muted-foreground md:flex md:text-sm">
            <CalendarDays
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="whitespace-nowrap">{persianDate}</span>
          </div>

          {canInstall ? <PWAInstallButton /> : null}

          <Separator
            orientation="vertical"
            className="hidden h-6 md:block"
            aria-hidden="true"
          />

          <div className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserRound className="size-4" aria-hidden="true" />
            </span>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-xs font-medium">{user.full_name}</p>
              <p className="text-[10px] text-muted-foreground" dir="ltr">
                {toFaDigits(user.phone)}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 sm:size-9"
            onClick={logout}
            disabled={loading}
            aria-label="خروج از حساب"
            title="خروج از حساب"
          >
            {loading ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <LogOut className="size-4" />
            )}
          </Button>
        </div>
      </div>
    </header>
  );
};

export default Header;
