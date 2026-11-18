"use client";

import { useEffect } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useFocusSessions, useStartFocus } from "@/lib/data/study";
import type { FocusSession } from "@/lib/data/types";
import { BREAK_MINUTES, DEFAULT_FOCUS_MINUTES, endIsNews, formatCountdown, isRunning, remainingMs, watchedSession } from "@/lib/domain/focus";
import { buzz, chime, claimEnd, markSeenRunning, notify, sawRunning } from "@/lib/study/focus-alerts";
import { useNow } from "@/lib/use-now";
import { useSeconds } from "@/lib/use-seconds";
import { cn } from "@/lib/utils";

/**
 * A running focus timer or break, shown on every page (the status bar on a
 * tablet or laptop, the top bar on a phone), and what happens when its time
 * is up. The minute clock finds the session cheaply; only while one is being
 * watched does the second clock run.
 */
export function FocusPill({ compact = false }: { compact?: boolean }) {
  const now = useNow();
  const sessions = useFocusSessions();
  const watched = now ? watchedSession(sessions.data ?? [], now) : null;
  return watched ? <Watching key={watched.id} session={watched} compact={compact} /> : null;
}

function Watching({ session, compact }: { session: FocusSession; compact: boolean }) {
  const now = useSeconds();
  const start = useStartFocus();
  const running = now ? isRunning(session, now) : false;

  useEffect(() => {
    if (running) markSeenRunning(session.id);
  }, [running, session.id]);

  // Its end, once, on a page that saw it run, while that is news (not after the phone slept through it).
  useEffect(() => {
    if (!now || running || !endIsNews(session, sawRunning(session.id), now) || !claimEnd(session.id)) return;
    chime();
    buzz();
    const begin = (kind: "focus" | "break", minutes: number) =>
      start.mutate({ id: crypto.randomUUID(), kind, minutes, label: null, assignment_id: null, deck_id: null, at: new Date() });
    if (session.kind === "focus") {
      toast("Time is up", {
        description: `${session.minutes} minutes of focus done. Take a ${BREAK_MINUTES}-minute break?`,
        duration: 20_000,
        action: { label: "Start break", onClick: () => begin("break", BREAK_MINUTES) },
      });
      void notify("Time is up", `${session.minutes} minutes of focus done. Take a ${BREAK_MINUTES}-minute break.`);
    } else {
      toast("Break is over", {
        description: "Ready for another focus?",
        duration: 20_000,
        action: { label: "Start focus", onClick: () => begin("focus", DEFAULT_FOCUS_MINUTES) },
      });
      void notify("Break is over", "Ready for another focus?");
    }
  }, [now, running, session, start]);

  if (!now || !running) return null;
  const left = formatCountdown(remainingMs(session, now));
  const what = session.kind === "break" ? "Break" : "Focus";
  return (
    <Link
      href="/study"
      aria-label={`${what}: ${left} left. Open the focus timer`}
      data-focus-pill
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
        compact ? "h-8 border border-gold-line px-2.5 text-[13px]" : "h-[20px] px-1.5 text-[11.5px] hover:bg-hover",
      )}
    >
      <span className={cn("size-1.5 rounded-full", session.kind === "break" ? "bg-ink-3" : "bg-gold")} />
      {!compact && <span className="text-ink-2">{what}</span>}
      <span className="font-medium text-gold tabular">{left}</span>
    </Link>
  );
}
