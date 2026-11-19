import { addDays } from "@/lib/dates";
import { isDue } from "@/lib/domain/habits";
import { toISODate } from "@/lib/domain/local-date";

// The numbers behind Level Up's charts: workouts week by week, habits day by
// day over months, and a goal's value over time. Weeks start on Monday.

/** The Monday on or before a day, at midnight. */
export function mondayOf(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7));
  return out;
}

export type WeekCount = { week: string; workouts: number; sets: number };

/** Finished workouts in each of the last `weeks` weeks, oldest first, this week last. */
export function workoutsByWeek(workouts: { started_at: string; sets: number }[], today: Date, weeks: number): WeekCount[] {
  const thisWeek = mondayOf(today);
  const out: WeekCount[] = [];
  const byWeek = new Map<string, WeekCount>();
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const row = { week: toISODate(addDays(thisWeek, -7 * i)), workouts: 0, sets: 0 };
    out.push(row);
    byWeek.set(row.week, row);
  }
  for (const w of workouts) {
    const row = byWeek.get(toISODate(mondayOf(new Date(w.started_at))));
    if (!row) continue;
    row.workouts += 1;
    row.sets += w.sets;
  }
  return out;
}

/** A habit as the history needs it: its weekdays, the day it started, and the days it was done. */
export type HabitLike = { days: number; since: string; done: ReadonlySet<string> };

export type HistoryDay = { date: string; due: number; done: number };

/**
 * Day by day for the `weeks` weeks ending this week: how many habits were
 * due and how many of those were done. Each week is a column of seven days,
 * Monday first; days after today are null. A habit is due on its weekdays
 * from the day it started. A tick on a day it was not due does not count.
 */
export function habitHistory(habits: HabitLike[], today: Date, weeks: number): (HistoryDay | null)[][] {
  const todayKey = toISODate(today);
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  const columns: (HistoryDay | null)[][] = [];
  for (let w = 0; w < weeks; w += 1) {
    const column: (HistoryDay | null)[] = [];
    for (let d = 0; d < 7; d += 1) {
      const day = addDays(first, w * 7 + d);
      const date = toISODate(day);
      if (date > todayKey) {
        column.push(null);
        continue;
      }
      let due = 0;
      let done = 0;
      for (const h of habits) {
        if (date < h.since || !isDue(h.days, day)) continue;
        due += 1;
        if (h.done.has(date)) done += 1;
      }
      column.push({ date, due, done });
    }
    columns.push(column);
  }
  return columns;
}

/** How full a day is: 0 nothing done, 1 under half, 2 half or more, 3 all. Null when nothing was due. */
export function historyLevel(day: HistoryDay): 0 | 1 | 2 | 3 | null {
  if (!day.due) return null;
  if (day.done === 0) return 0;
  if (day.done >= day.due) return 3;
  return day.done / day.due >= 0.5 ? 2 : 1;
}

export type DoneShare = { done: number; due: number; share: number };

/**
 * The share of due habit days done over the `days` days before today. Today
 * is left out while it is still open. Null when nothing was due.
 */
export function doneShare(habits: HabitLike[], today: Date, days: number): DoneShare | null {
  let due = 0;
  let done = 0;
  for (let i = 1; i <= days; i += 1) {
    const day = addDays(today, -i);
    const date = toISODate(day);
    for (const h of habits) {
      if (date < h.since || !isDue(h.days, day)) continue;
      due += 1;
      if (h.done.has(date)) done += 1;
    }
  }
  return due ? { done, due, share: done / due } : null;
}

export type GoalPoint = { day: string; value: number };

/** A goal's value at the end of each day it changed, oldest first. */
export function goalSeries(entries: { value: number; at: string }[]): GoalPoint[] {
  const byDay = new Map<string, number>();
  for (const e of [...entries].sort((a, b) => a.at.localeCompare(b.at))) byDay.set(toISODate(new Date(e.at)), Number(e.value));
  return [...byDay].map(([day, value]) => ({ day, value }));
}
