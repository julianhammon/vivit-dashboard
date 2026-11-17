import type { Assignment } from "@/lib/data/types";
import { daysBetween, dueMoment, fromISODate, toISODate } from "@/lib/domain/local-date";

// What needs attention, worked out by fixed rules rather than AI: fast,
// offline, explainable and testable. The assistant builds on this later.
//
//   Overdue    not done, and its due moment has passed
//   Today      not done, due today, not yet overdue
//   Coming up  not done, due in the next 7 days
//   Later      not done, due after that
//   No date    not done, no due date
//
// An item with no time is due at the end of its day. An item with a time is
// overdue a minute after it.

/** Minutes assumed for planning when an item has no estimate. */
export const DEFAULT_ESTIMATE_MIN = 30;

export type Attention = {
  overdue: Assignment[];
  today: Assignment[];
  upcoming: Assignment[];
  later: Assignment[];
  undated: Assignment[];
  /** Finished today, for the progress ring. */
  doneToday: Assignment[];
};

function byDue(a: Assignment, b: Assignment): number {
  const da = a.due_date ?? "9999-12-31";
  const db = b.due_date ?? "9999-12-31";
  if (da !== db) return da < db ? -1 : 1;
  // Within a day, timed items first, in time order.
  if (a.due_time && b.due_time) return a.due_time < b.due_time ? -1 : a.due_time > b.due_time ? 1 : 0;
  if (a.due_time) return -1;
  if (b.due_time) return 1;
  return a.created_at < b.created_at ? -1 : 1;
}

export function isOpen(a: Assignment): boolean {
  return a.status !== "done" && !a.deleted_at;
}

export function isOverdue(a: Assignment, now: Date): boolean {
  return isOpen(a) && a.due_date !== null && dueMoment(a.due_date, a.due_time) < now;
}

export function attention(items: Assignment[], now: Date): Attention {
  const today = toISODate(now);
  const result: Attention = { overdue: [], today: [], upcoming: [], later: [], undated: [], doneToday: [] };

  for (const item of items) {
    if (item.deleted_at) continue;

    if (item.status === "done") {
      if (item.completed_at && toISODate(new Date(item.completed_at)) === today) result.doneToday.push(item);
      continue;
    }

    if (!item.due_date) {
      result.undated.push(item);
    } else if (dueMoment(item.due_date, item.due_time) < now) {
      result.overdue.push(item);
    } else if (item.due_date === today) {
      result.today.push(item);
    } else if (daysBetween(now, fromISODate(item.due_date)) <= 7) {
      result.upcoming.push(item);
    } else {
      result.later.push(item);
    }
  }

  result.overdue.sort(byDue);
  result.today.sort(byDue);
  result.upcoming.sort(byDue);
  result.later.sort(byDue);
  result.undated.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  result.doneToday.sort((a, b) => ((a.completed_at ?? "") < (b.completed_at ?? "") ? -1 : 1));
  return result;
}

/** Planned minutes for each of the next `days` days, today first. Overdue work counts toward today. */
export function workload(items: Assignment[], now: Date, days = 7): number[] {
  const load = Array.from({ length: days }, () => 0);
  for (const item of items) {
    if (!isOpen(item) || !item.due_date) continue;
    const offset = daysBetween(now, fromISODate(item.due_date));
    const slot = offset < 0 ? 0 : offset;
    if (slot < days) load[slot] += item.estimate_min ?? DEFAULT_ESTIMATE_MIN;
  }
  return load;
}

/** Total of the estimates given, and how many items had none. */
export function estimateOf(items: Assignment[]): { minutes: number; missing: number } {
  let minutes = 0;
  let missing = 0;
  for (const item of items) {
    if (item.estimate_min) minutes += item.estimate_min;
    else missing += 1;
  }
  return { minutes, missing };
}

/** The next test or quiz that is not done and not past. */
export function nextTest(items: Assignment[], now: Date): Assignment | null {
  const today = toISODate(now);
  const tests = items
    .filter((a) => isOpen(a) && (a.kind === "test" || a.kind === "quiz") && a.due_date !== null && a.due_date >= today)
    .sort(byDue);
  return tests[0] ?? null;
}

/** A suggested order for what is due now: overdue first, then today's by time, shortest first on ties. */
export function suggestedOrder(groups: Pick<Attention, "overdue" | "today">): Assignment[] {
  const shortestFirst = (a: Assignment, b: Assignment) =>
    (a.estimate_min ?? DEFAULT_ESTIMATE_MIN) - (b.estimate_min ?? DEFAULT_ESTIMATE_MIN);
  const timed = groups.today.filter((a) => a.due_time);
  const untimed = groups.today.filter((a) => !a.due_time).sort(shortestFirst);
  return [...[...groups.overdue].sort(shortestFirst), ...timed, ...untimed];
}
