"use client";

import { useMemo, useSyncExternalStore } from "react";

// The current time to the second, for countdowns. Like useNow, null on the
// server and during hydration. It only ticks while something is subscribed,
// so mount it only where a clock is actually on screen.

const listeners = new Set<() => void>();
let current: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

function secondOf(ms: number): number {
  return Math.floor(ms / 1000) * 1000;
}

function refresh(): void {
  const next = secondOf(Date.now());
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
    timer = setInterval(refresh, 250);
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
  if (current === null) current = secondOf(Date.now());
  return current;
}

function getServerSnapshot(): number | null {
  return null;
}

export function useSeconds(): Date | null {
  const ms = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => (ms === null ? null : new Date(ms)), [ms]);
}
