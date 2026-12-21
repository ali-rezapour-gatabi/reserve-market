"use client"

import { useSyncExternalStore } from "react"

/**
 * Mirrors the panel's desktop breakpoint (`lg`). Below it, dialogs are
 * rendered as bottom drawers instead of centered modals.
 */
const MOBILE_QUERY = "(max-width: 1023.98px)"

let mediaQuery: MediaQueryList | null = null

function getMediaQuery() {
  if (typeof window === "undefined") {
    return null
  }

  mediaQuery ??= window.matchMedia(MOBILE_QUERY)

  return mediaQuery
}

function subscribe(onStoreChange: () => void) {
  const query = getMediaQuery()

  if (!query) {
    return () => {}
  }

  query.addEventListener("change", onStoreChange)

  return () => query.removeEventListener("change", onStoreChange)
}

function getSnapshot() {
  return getMediaQuery()?.matches ?? false
}

function getServerSnapshot() {
  return false
}

export function useIsMobile() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
