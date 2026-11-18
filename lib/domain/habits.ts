// Rules for habits: which days one is due, its streak, and its strength.
//
// The streak counts due days done in a row. Strength is a slower number that
// one missed day only dents: every due day moves it a step towards 100% if it
// was done and towards 0% if it was not. Thirteen days in a row from nothing
// gets it to half.

import { toISODate } from "@/lib/domain/local-date";

export const EVERY_DAY = 127;
export const WEEKDAYS = 0b0111110; // Monday to Friday
export const WEEKENDS = 0b1000001; // Saturday and Sunday

/** Weekday letters, Sunday first, matching the bit order. */
export const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"] as const;
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export function isDue(days: number, date: Date): boolean {
  return (days & (1 << date.getDay())) !== 0;
}

/** "Every day", "Weekdays", "Weekends", or "Mon, Wed, Fri". */
export function describeDays(days: number): string {
  if (days === EVERY_DAY) return "Every day";
  if (days === WEEKDAYS) return "Weekdays";
  if (days === WEEKENDS) return "Weekends";
  return DAY_NAMES.filter((_, i) => days & (1 << i))
    .map((name) => name.slice(0, 3))
    .join(", ");
}

function previousDay(d: Date): Date {
  const out = new Date(d);
  out.setDate(out.getDate() - 1);
  return out;
}

export type Streak = {
  /** Due days done in a row, up to today, or up to yesterday while today is still open. */
  count: number;
  doneToday: boolean;
  dueToday: boolean;
  /** Due today, not done yet, with a streak of two or more riding on it. */
  atRisk: boolean;
};

/**
 * The current streak. Days a habit is not due are skipped, so a Monday,
 * Wednesday, Friday habit keeps its streak over the weekend. Today only
 * breaks the streak once it is over, so an unticked today is "at risk",
 * not lost. Looks back no further than `since` (the day the habit started).
 */
export function streak(days: number, checked: ReadonlySet<string>, today: Date, since: string): Streak {
  const dueToday = isDue(days, today);
  const doneToday = checked.has(toISODate(today));
  let count = doneToday ? 1 : 0;
  let day = previousDay(today);
  // A year and a bit is plenty, and keeps a bad `since` from looping forever.
  for (let i = 0; i < 400 && toISODate(day) >= since; i += 1) {
    if (isDue(days, day)) {
      if (!checked.has(toISODate(day))) break;
      count += 1;
    }
    day = previousDay(day);
  }
  return { count, doneToday, dueToday, atRisk: dueToday && !doneToday && count >= 2 };
}

/**
 * The Life group of Needs attention: habits due today and not done yet, with
 * a streak of two or more that breaks if today is missed. Longest streak first.
 */
export function streaksAtRisk<T extends { streak: Streak }>(habits: readonly T[]): T[] {
  return habits.filter((h) => h.streak.atRisk).sort((a, b) => b.streak.count - a.streak.count);
}

/** How much one due day moves strength: half-way in thirteen days. */
export const STRENGTH_STEP = 1 - Math.pow(0.5, 1 / 13);

/**
 * Strength from 0 to 1, built up over every due day from `since` to today.
 * Today counts only once it is done, so an open day does not pull it down.
 */
export function strength(days: number, checked: ReadonlySet<string>, today: Date, since: string): number {
  const todayKey = toISODate(today);
  const dates: Date[] = [];
  let day = new Date(today);
  for (let i = 0; i < 400 && toISODate(day) >= since; i += 1) {
    dates.push(day);
    day = previousDay(day);
  }
  let score = 0;
  for (const d of dates.reverse()) {
    if (!isDue(days, d)) continue;
    const key = toISODate(d);
    const done = checked.has(key);
    if (key === todayKey && !done) continue;
    score = score * (1 - STRENGTH_STEP) + (done ? STRENGTH_STEP : 0);
  }
  return score;
}

/** The last `count` days, oldest first, ending today. */
export function recentDays(today: Date, count: number): Date[] {
  const out: Date[] = [];
  let day = new Date(today);
  for (let i = 0; i < count; i += 1) {
    out.unshift(day);
    day = previousDay(day);
  }
  return out;
}
