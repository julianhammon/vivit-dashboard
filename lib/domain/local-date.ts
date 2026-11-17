// Conversions between the database's date and time strings and local Dates.
// "Local" means the device's time zone, which is the reader's.

/** Date -> "2026-11-13" in local time. */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "2026-11-13" -> local midnight. */
export function fromISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Date -> "17:05:00" in local time. */
export function toISOTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;
}

/** "17:05:00" or "17:05" -> [17, 5]. */
export function parseTime(s: string): [number, number] {
  const [h, m] = s.split(":").map(Number);
  return [h, m];
}

/** The moment something is due: its time if it has one, otherwise the end of that day. */
export function dueMoment(dueDate: string, dueTime: string | null): Date {
  const d = fromISODate(dueDate);
  if (dueTime) {
    const [h, m] = parseTime(dueTime);
    d.setHours(h, m, 0, 0);
  } else {
    d.setHours(23, 59, 59, 999);
  }
  return d;
}

/** Whole calendar days from `from` to `to`, ignoring the time of day. */
export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** "17:00:00" -> "5:00 PM". */
export function formatTimeOfDay(s: string): string {
  const [h, m] = parseTime(s);
  return clock.format(new Date(2000, 0, 1, h, m));
}
