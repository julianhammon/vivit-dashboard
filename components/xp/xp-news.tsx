"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Award, Star, Target, Trophy } from "lucide-react";
import { stillTrue, whatsNew, type News, type Seen, type XpReport } from "@/lib/domain/xp";
import { useNow } from "@/lib/use-now";
import { useXp } from "@/lib/xp/use-xp";

// A badge earned, a challenge finished or a new level, said the moment it
// happens, wherever the student is in the app. It floats at the top and
// lets every tap through, and it waits for any toast with an Undo to go
// first, so it never covers one. What this device has already announced is
// remembered, so nothing is said twice.

const KEY = "vivit.xp.seen";
const SHOW_MS = 4200;
const WAIT_MS = 400;
const MAX_WAIT_MS = 9000;

function readSeen(): Seen | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Seen>;
    return Array.isArray(value.keys) && typeof value.level === "number" ? { keys: value.keys.filter((k) => typeof k === "string"), level: value.level } : null;
  } catch {
    return null;
  }
}

function writeSeen(seen: Seen): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    // A private window can refuse storage; the news may then repeat, which is harmless.
  }
}

// The news waiting to be shown, oldest first.
const EMPTY: News[] = [];
let queue: News[] = EMPTY;
const listeners = new Set<() => void>();
function setQueue(next: News[]) {
  queue = next;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Notes anything new since this device last looked, and queues it to be shown. */
function takeNews(report: XpReport) {
  const seen = readSeen();
  const { news, seen: next } = whatsNew(seen, report);
  if (!seen || next.keys.length !== seen.keys.length || next.level !== seen.level) writeSeen(next);
  if (news.length) setQueue([...queue, ...news]);
}

const ICON = { badge: Award, challenge: Target, level: Star, summary: Trophy } as const;

export function XpNews() {
  const now = useNow();
  const xp = useXp(now);
  const waiting = useSyncExternalStore(subscribe, () => queue, () => EMPTY);
  const [shown, setShown] = useState<{ news: News; id: number } | null>(null);
  const latest = useRef(xp);

  useEffect(() => {
    latest.current = xp;
    if (xp) takeNews(xp);
  }, [xp]);

  // One at a time, once no toast is showing.
  useEffect(() => {
    if (shown || waiting.length === 0) return;
    const started = Date.now();
    let timer = 0;
    const attempt = () => {
      if (document.querySelector("[data-sonner-toast]") && Date.now() - started < MAX_WAIT_MS) {
        timer = window.setTimeout(attempt, WAIT_MS);
        return;
      }
      // Skip anything taken back while it waited, like a badge whose homework was undone.
      const rest = [...queue];
      let next = rest.shift();
      while (next && latest.current && !stillTrue(next, latest.current)) next = rest.shift();
      setQueue(rest);
      if (next) setShown({ news: next, id: started });
    };
    timer = window.setTimeout(attempt, 150);
    return () => window.clearTimeout(timer);
  }, [waiting, shown]);

  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [shown]);

  const Icon = shown ? ICON[shown.news.kind] : Trophy;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+10px)] z-[60] flex justify-center px-4">
      {shown && (
        <div
          key={shown.id}
          className="flex max-w-[380px] min-w-0 animate-in items-center gap-3 rounded-full border border-gold-line bg-panel py-1.5 pr-4 pl-1.5 duration-300 fade-in slide-in-from-top-2 motion-reduce:animate-none"
          data-xp-news={shown.news.kind}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold text-black">
            <Icon className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <b className="block truncate text-[13.5px] font-semibold">{shown.news.title}</b>
            <span className="block truncate text-[12px] text-ink-2">{shown.news.detail}</span>
          </span>
        </div>
      )}
    </div>
  );
}
