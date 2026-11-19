import type { SleepLog } from "@/lib/data/types";
import { addDays } from "@/lib/dates";
import { fromISODate, toISODate } from "@/lib/domain/local-date";

// Sleep: how long a night was, from bedtime and wake-up time, and what the
// charts show. A night is named by the date it began, so the night of Monday
// into Tuesday is Monday's, and it is logged on Tuesday morning.

/** The line drawn across the sleep chart, in minutes. */
export const SLEEP_LINE_MINUTES = 8 * 60;

/** Shorter or longer than these and the times are probably mistyped. */
export const SLEEP_MIN_MINUTES = 30;
export const SLEEP_MAX_MINUTES = 16 * 60;

export const QUALITY_LABEL: Record<number, string> = { 1: "Poor", 2: "Fair", 3: "OK", 4: "Good", 5: "Great" };

function clockMinutes(time: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** Minutes from bedtime to wake-up, "23:30" to "07:10", across midnight when it needs to. Null for times that cannot be read. */
export function minutesAsleep(bed: string, wake: string): number | null {
  const b = clockMinutes(bed);
  const w = clockMinutes(wake);
  if (b === null || w === null) return null;
  return (w - b + 1440) % 1440;
}

/** What is wrong with a night's times, or null if they make sense. */
export function sleepProblem(minutes: number | null): string | null {
  if (minutes === null) return "Put in when you went to bed and when you woke up.";
  if (minutes < SLEEP_MIN_MINUTES) return "Those times are less than half an hour apart. Check them.";
  if (minutes > SLEEP_MAX_MINUTES) return `That comes to ${formatSleep(minutes)}. Check the times.`;
  return null;
}

/** "7h 40m", "8h", "45m". */
export function formatSleep(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** The night before a day: the one logged that morning. */
export function nightBefore(today: string): string {
  return toISODate(addDays(fromISODate(today), -1));
}

export type Night = { night: string; log: SleepLog | null };

/** The last `count` nights, oldest first, ending with last night. */
export function recentNights(logs: SleepLog[], today: string, count: number): Night[] {
  const byNight = new Map(logs.map((l) => [l.night, l]));
  const last = fromISODate(nightBefore(today));
  const out: Night[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const night = toISODate(addDays(last, -i));
    out.push({ night, log: byNight.get(night) ?? null });
  }
  return out;
}

export type SleepAverage = { minutes: number; logged: number };

/** The average over the nights logged out of the last `count`, or null with none logged. */
export function averageSleep(logs: SleepLog[], today: string, count = 7): SleepAverage | null {
  const logged = recentNights(logs, today, count).flatMap((n) => (n.log ? [n.log.minutes] : []));
  if (!logged.length) return null;
  return { minutes: Math.round(logged.reduce((a, b) => a + b, 0) / logged.length), logged: logged.length };
}
