"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import "altcha";
import type {} from "altcha/types/react";

type AltchaWidgetProps = {
  onPayloadChange: (payload: string | null) => void;
};

type AltchaStateEvent = CustomEvent<{
  state: string;
  payload?: string;
}>;

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function AltchaWidget({ onPayloadChange }: AltchaWidgetProps) {
  const widgetRef = useRef<HTMLElement>(null);
  const mounted = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (!mounted) return;

    const widget = widgetRef.current;

    if (!widget) return;

    const handleStateChange = (event: Event) => {
      const detail = (event as AltchaStateEvent).detail;

      if (detail.state === "verified" && detail.payload) {
        onPayloadChange(detail.payload);
      } else {
        onPayloadChange(null);
      }
    };

    widget.addEventListener("statechange", handleStateChange);

    return () => {
      widget.removeEventListener("statechange", handleStateChange);
    };
  }, [mounted, onPayloadChange]);

  if (!mounted) {
    return (
      <div
        className="h-[54px] w-full max-w-[320px] animate-pulse rounded-md bg-muted"
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="w-full">
      <altcha-widget
        ref={widgetRef}
        challenge="/api/altcha/challenge"
        name="altcha"
        language="en"
      />
    </div>
  );
}
