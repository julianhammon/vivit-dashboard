// Rules for the calendar: which days a month or week shows, what falls on
// each day, how full each day is, and how far off each test is.

import type { Assignment } from "@/lib/data/types";
import { DEFAULT_ESTIMATE_MIN, isOpen } from "@/lib/domain/attention";
import { daysBetween, fromISODate, toISODate } from "@/lib/domain/local-date";

export type Day = { date: string; inMonth: boolean };

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

/**
 * The days a month view shows: whole weeks, Sunday first, starting on the
 * Sunday on or before the 1st, so it is 5 or 6 rows. Days from the months
 * either side are marked as not in the month.
 */
export function monthDays(year: number, month: number): Day[] {
  const first = new Date(year, month, 1);
  const start = addDays(first, -first.getDay());
  const last = new Date(year, month + 1, 0);
  const end = addDays(last, 6 - last.getDay());
  const days: Day[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push({ date: toISODate(d), inMonth: d.getMonth() === month });
  return days;
}

/** The seven days, Sunday to Saturday, of the week that contains `date`. */
export function weekDays(date: Date): string[] {
  const start = addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -date.getDay());
  return Array.from({ length: 7 }, (_, i) => toISODate(addDays(start, i)));
}

const KIND_ORDER: Record<string, number> = { test: 0, quiz: 1, project: 2, homework: 3, reading: 4, other: 5 };

/**
 * What is due on each day, for the days asked about. Within a day: timed
 * items by time first, then tests and quizzes before other work, then by title.
 */
export function itemsByDay(items: readonly Assignment[], days: readonly string[]): Map<string, Assignment[]> {
  const wanted = new Set(days);
  const map = new Map<string, Assignment[]>(days.map((d) => [d, []]));
  for (const item of items) {
    if (item.deleted_at || !item.due_date || !wanted.has(item.due_date)) continue;
    map.get(item.due_date)?.push(item);
  }
  for (const list of map.values()) {
    list.sort(
      (a, b) =>
        (a.due_time ?? "99").localeCompare(b.due_time ?? "99") ||
        (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) ||
        a.title.localeCompare(b.title),
    );
  }
  return map;
}

/** Minutes of open work due on each day; items without an estimate count as the default. */
export function minutesByDay(byDay: ReadonlyMap<string, Assignment[]>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [date, list] of byDay) {
    out.set(
      date,
      list.filter(isOpen).reduce((sum, a) => sum + (a.estimate_min ?? DEFAULT_ESTIMATE_MIN), 0),
    );
  }
  return out;
}

export function isTest(item: Pick<Assignment, "kind">): boolean {
  return item.kind === "test" || item.kind === "quiz";
}

export type Countdown = { item: Assignment; days: number };

/**
 * Tests and quizzes not yet done, soonest first, with whole days to go:
 * 0 is today, and a negative number is one whose day has passed.
 */
export function testCountdowns(items: readonly Assignment[], today: Date, horizonDays = 60): Countdown[] {
  return items
    .filter((a) => !a.deleted_at && isTest(a) && isOpen(a) && a.due_date)
    .map((item) => ({ item, days: daysBetween(today, fromISODate(item.due_date as string)) }))
    .filter((c) => c.days >= -7 && c.days <= horizonDays)
    .sort((a, b) => a.days - b.days || (a.item.due_time ?? "99").localeCompare(b.item.due_time ?? "99"));
}

/** "Today", "Tomorrow", "In 3 days", "Yesterday", "2 days ago". */
export function countdownText(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}
