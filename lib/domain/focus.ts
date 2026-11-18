import type { FocusSession } from "@/lib/data/types";
import { addDays, formatClock, startOfDay } from "@/lib/dates";

// Focus sessions. Time is worked out from when one started and how long it is
// set for, never counted on the device, so it stays right when the app is
// closed, the phone locks or the page reloads.

export const FOCUS_CHOICES = [15, 25, 50] as const;
export const DEFAULT_FOCUS_MINUTES = 25;
export const BREAK_MINUTES = 5;
export const EXTEND_MINUTES = 5;
/** After a focus session runs its course, a break is offered for this long. */
export const BREAK_OFFER_MINUTES = 10;
/**
 * How long after its end a session is still watched. An end noticed within it,
 * on a page that saw the session running, is on time: a background tab holds
 * timers back by up to a minute. Later than that (the phone was locked, the app
 * closed) it is old news, and no chime plays.
 */
export const NOTICE_WINDOW_MS = 2 * 60_000;
/** The longest "what for" kept. */
export const LABEL_MAX = 80;

type Timed = Pick<FocusSession, "started_at" | "minutes" | "stopped_at" | "kind">;
type Made = Timed & { created_at: string };

export function endsAt(s: Timed): Date {
  return new Date(Date.parse(s.started_at) + s.minutes * 60_000);
}

export function isRunning(s: Timed, now: Date): boolean {
  return !s.stopped_at && now.getTime() < endsAt(s).getTime();
}

/** Milliseconds left, 0 once over or stopped. */
export function remainingMs(s: Timed, now: Date): number {
  if (s.stopped_at) return 0;
  return Math.max(0, endsAt(s).getTime() - now.getTime());
}

/** Whole minutes of focus a session counts for: up to when it stopped, or now, and never past its length. Breaks count for none. */
export function focusedMinutes(s: Timed, now: Date): number {
  if (s.kind !== "focus") return 0;
  const start = Date.parse(s.started_at);
  const end = Math.min(s.stopped_at ? Date.parse(s.stopped_at) : now.getTime(), endsAt(s).getTime());
  return Math.max(0, Math.floor((end - start) / 60_000));
}

/** Minutes of focus started between two moments, like the start and end of a local day. */
export function minutesBetween(sessions: Timed[], from: Date, to: Date, now: Date): number {
  return sessions
    .filter((s) => {
      const t = Date.parse(s.started_at);
      return t >= from.getTime() && t < to.getTime();
    })
    .reduce((sum, s) => sum + focusedMinutes(s, now), 0);
}

/** Minutes focused today and over the last seven days, today included. */
export function focusTotals(sessions: Timed[], now: Date): { today: number; week: number } {
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  return { today: minutesBetween(sessions, today, tomorrow, now), week: minutesBetween(sessions, addDays(today, -6), tomorrow, now) };
}

/** The most recent session: the one started last, and of two started in the same second, the one made last. */
export function latestSession<T extends Made>(sessions: T[]): T | null {
  let latest: T | null = null;
  for (const s of sessions) {
    if (!latest || s.started_at > latest.started_at || (s.started_at === latest.started_at && s.created_at > latest.created_at)) latest = s;
  }
  return latest;
}

/** True once a session has run its full length without being stopped. */
export function ranItsCourse(s: Timed, now: Date): boolean {
  return !s.stopped_at && now.getTime() >= endsAt(s).getTime();
}

/**
 * The session to keep an eye on: the latest one, while it runs and for the
 * notice window after it ends. Null once it is stopped or long over.
 */
export function watchedSession<T extends Made>(sessions: T[], now: Date): T | null {
  const s = latestSession(sessions);
  return s && !s.stopped_at && endsAt(s).getTime() > now.getTime() - NOTICE_WINDOW_MS ? s : null;
}

/**
 * Whether an end is news: the page saw the session running, and noticed its
 * end within the notice window. Otherwise the app was closed or asleep when
 * it ended, and the Study card says so quietly instead.
 */
export function endIsNews(s: Timed, sawItRun: boolean, noticedAt: Date): boolean {
  return sawItRun && ranItsCourse(s, noticedAt) && noticedAt.getTime() - endsAt(s).getTime() <= NOTICE_WINDOW_MS;
}

/** A break is offered for ten minutes after a focus session runs its course. */
export function breakOnOffer(s: Timed, now: Date): boolean {
  return s.kind === "focus" && ranItsCourse(s, now) && now.getTime() - endsAt(s).getTime() < BREAK_OFFER_MINUTES * 60_000;
}

/** Whether a session ended on the same day as `now`, so a time of day alone says when. */
export function endedToday(s: Timed, now: Date): boolean {
  return startOfDay(endsAt(s)).getTime() === startOfDay(now).getTime();
}

/** "Your 25-minute focus ended at 4:25 PM." */
export function endedLine(s: Timed): string {
  return `Your ${s.minutes}-minute ${s.kind === "break" ? "break" : "focus"} ended at ${formatClock(endsAt(s))}.`;
}

/** What a session is for, as typed: spaces tidied, kept short, null when empty. */
export function cleanLabel(text: string): string | null {
  const tidy = text.replace(/\s+/g, " ").trim().slice(0, LABEL_MAX).trim();
  return tidy || null;
}

/** "24:59", or "1:02:03" past an hour. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

/** "1 h 15 min", "40 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
