"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
  }>;
};

type NavigatorWithStandalone = Navigator & {
  standalone?: boolean;
};

export function PWAInstallButton({ className }: { className?: string }) {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const navigatorWithStandalone = window.navigator as NavigatorWithStandalone;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      navigatorWithStandalone.standalone === true;

    if (isStandalone) {
      return;
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (!installPrompt) return null;

  async function installApp() {
    if (!installPrompt) return;

    const prompt = installPrompt;
    setInstallPrompt(null);

    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      // The browser can reject the prompt if it is no longer valid.
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={installApp}
      className={className}
      aria-label="نصب اپلیکیشن اطلس پنل"
      title="نصب اپلیکیشن"
    >
      <Download className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">نصب اپلیکیشن</span>
      <span className="sm:hidden">نصب</span>
    </Button>
  );
}
