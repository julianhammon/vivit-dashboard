// Pure date helpers. No "now" in here: callers pass the date in, which keeps
// these testable and safe to import anywhere.

const LOCALE = "en-US";

const weekdayShort = new Intl.DateTimeFormat(LOCALE, { weekday: "short" });
const weekdayLong = new Intl.DateTimeFormat(LOCALE, { weekday: "long" });
const monthLong = new Intl.DateTimeFormat(LOCALE, { month: "long" });
const monthDay = new Intl.DateTimeFormat(LOCALE, { month: "short", day: "numeric" });
const clock = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit" });

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000);
}

/** Rounds up to the next multiple of `step` minutes. 8:51 with step 5 is 8:55. */
export function roundUpMinutes(d: Date, step: number): Date {
  const ms = step * 60_000;
  return new Date(Math.ceil(d.getTime() / ms) * ms);
}

export function greeting(hour: number, name?: string | null): string {
  const words = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
  return name ? `${words}, ${name}.` : `${words}.`;
}

/** "tonight" from 5 PM until 5 AM, "today" otherwise. */
export function todayOrTonight(hour: number): "today" | "tonight" {
  return hour >= 17 || hour < 5 ? "tonight" : "today";
}

/** 40 -> "40 min", 105 -> "1 h 45 min", 120 -> "2 h". */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** "Tuesday · November 10" */
export function formatLongDate(d: Date): string {
  return `${weekdayLong.format(d)} · ${monthLong.format(d)} ${d.getDate()}`;
}

export function formatMonthYear(d: Date): string {
  return `${monthLong.format(d)} ${d.getFullYear()}`;
}

/** "Fri, Nov 13" */
export function formatShortDate(d: Date): string {
  return `${weekdayShort.format(d)}, ${monthDay.format(d)}`;
}

/** "6:42 PM" */
export function formatClock(d: Date): string {
  return clock.format(d);
}

export function weekdayInitial(d: Date): string {
  return weekdayShort.format(d).charAt(0);
}

export function weekdayName(d: Date): string {
  return weekdayLong.format(d);
}

export function weekdayAbbr(d: Date): string {
  return weekdayShort.format(d);
}

/**
 * How a due date reads, given how many days away it is from `today`.
 * Negative is overdue. Within a week it is the weekday, after that the date.
 */
export function dueLabel(daysAway: number, today: Date): string {
  if (daysAway < 0) {
    const n = -daysAway;
    return `Overdue ${n} ${n === 1 ? "day" : "days"}`;
  }
  if (daysAway === 0) return "Today";
  if (daysAway === 1) return "Tomorrow";
  const date = addDays(startOfDay(today), daysAway);
  return daysAway < 7 ? weekdayShort.format(date) : monthDay.format(date);
}

/**
 * The cells of a month calendar that starts its weeks on Sunday: leading
 * blanks (null) for the days before the 1st, then the day numbers.
 * `month` is 0 for January.
 */
export function monthGrid(year: number, month: number): (number | null)[] {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  return cells;
}
