import type { Assignment } from "@/lib/data/types";
import { dueLabel } from "@/lib/dates";
import { daysBetween, dueMoment, formatTimeOfDay, fromISODate } from "@/lib/domain/local-date";

export type DueText = { text: string; tone: "overdue" | "today" | "future" | "none" };

/** How an assignment's due date reads on a row: "Overdue 2 days", "11:59 PM", "Fri · 5:00 PM", "Dec 3". */
export function dueText(item: Pick<Assignment, "due_date" | "due_time">, now: Date): DueText {
  if (!item.due_date) return { text: "No date", tone: "none" };

  const days = daysBetween(now, fromISODate(item.due_date));
  const time = item.due_time ? formatTimeOfDay(item.due_time) : null;
  const overdue = dueMoment(item.due_date, item.due_time) < now;

  if (overdue) {
    return { text: days === 0 ? `Overdue · ${time}` : dueLabel(days, now), tone: "overdue" };
  }
  if (days === 0) {
    const hour = now.getHours();
    return { text: time ?? (hour >= 17 || hour < 5 ? "Tonight" : "Today"), tone: "today" };
  }
  const label = dueLabel(days, now);
  return { text: time ? `${label} · ${time}` : label, tone: "future" };
}
