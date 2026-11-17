"use client";

import { useMemo, useSyncExternalStore } from "react";

// The current time, to the minute, for anything that depends on "now":
// the greeting, due labels, the calendar, the clock.
//
// It is null while the page is rendered on the server and during hydration,
// because the server does not know the reader's clock or time zone. Components
// render a placeholder for that first pass and the real value right after.

const listeners = new Set<() => void>();
let current: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

function minuteOf(ms: number): number {
  return Math.floor(ms / 60_000) * 60_000;
}

function refresh(): void {
  const next = minuteOf(Date.now());
  if (next !== current) {
    current = next;
    listeners.forEach((notify) => notify());
  }
}

function onVisible(): void {
  if (document.visibilityState === "visible") refresh();
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  if (timer === null) {
    timer = setInterval(refresh, 15_000);
    // Timers pause while an installed app sits in the background.
    document.addEventListener("visibilitychange", onVisible);
  }
  return () => {
    listeners.delete(notify);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}

function getSnapshot(): number | null {
  if (current === null) current = minuteOf(Date.now());
  return current;
}

function getServerSnapshot(): number | null {
  return null;
}

export function useNow(): Date | null {
  const ms = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => (ms === null ? null : new Date(ms)), [ms]);
}
