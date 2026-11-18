import type { FocusSession } from "@/lib/data/types";

// Focus sessions. Time is worked out from when one started and how long it is
// set for, never counted on the device, so it stays right when the app is
// closed, the phone locks or the page reloads.

export const FOCUS_CHOICES = [15, 25, 50] as const;
export const BREAK_MINUTES = 5;
export const EXTEND_MINUTES = 5;

type Timed = Pick<FocusSession, "started_at" | "minutes" | "stopped_at" | "kind">;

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
