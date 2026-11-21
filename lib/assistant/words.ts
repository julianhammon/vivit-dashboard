// Dates and times in the words people use, and homework sorted the way Needs
// attention sorts it. Shared by the assistant's tools, and free of anything
// server- or browser-only, so the unit tests can load it.

import type { AssistantContext, SnapAssignment } from "@/lib/assistant/protocol";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function utcDay(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Days from `today` to `date`, both "YYYY-MM-DD": 0 today, 1 tomorrow, -1 yesterday. */
export function daysFrom(today: string, date: string): number {
  return utcDay(date) - utcDay(today);
}

/** "2026-11-18" moved by `days`. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** "17:05" as "5:05 PM". */
export function clockWords(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Fri, Nov 20 at 5:00 PM". */
export function dueWords(date: string | null, time: string | null): string | null {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  return `${WEEKDAY[day.getUTCDay()]}, ${MONTH[m - 1]} ${d}${time ? ` at ${clockWords(time)}` : ""}`;
}

/** "today", "yesterday", "tomorrow", or "Wed, Nov 18". */
export function dayWords(date: string, today: string): string {
  const n = daysFrom(today, date);
  if (n === 0) return "today";
  if (n === -1) return "yesterday";
  if (n === 1) return "tomorrow";
  return dueWords(date, null) ?? date;
}

/** "1 card", "3 cards". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

/** “A title”, cut short when it is long. */
export function quoted(title: string): string {
  return `“${title.length > 60 ? `${title.slice(0, 57)}…` : title}”`;
}

export type Groups = Record<"overdue" | "due_today" | "next_7_days" | "later" | "no_date" | "done_recently", SnapAssignment[]>;

/** Sorts the snapshot's homework the way Needs attention does, on the student's own clock. */
export function groupHomework(items: SnapAssignment[], ctx: Pick<AssistantContext, "today" | "time">): Groups {
  const groups: Groups = { overdue: [], due_today: [], next_7_days: [], later: [], no_date: [], done_recently: [] };
  for (const a of items) {
    if (a.status === "done") groups.done_recently.push(a);
    else if (!a.due_date) groups.no_date.push(a);
    else if (a.due_date < ctx.today || (a.due_date === ctx.today && a.due_time !== null && a.due_time < ctx.time)) groups.overdue.push(a);
    else if (a.due_date === ctx.today) groups.due_today.push(a);
    else if (daysFrom(ctx.today, a.due_date) <= 7) groups.next_7_days.push(a);
    else groups.later.push(a);
  }
  const byDue = (a: SnapAssignment, b: SnapAssignment) =>
    (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99");
  for (const list of Object.values(groups)) list.sort(byDue);
  return groups;
}
