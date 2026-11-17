import * as chrono from "chrono-node";
import type { Course, Kind } from "@/lib/data/types";
import { toISODate, toISOTime } from "@/lib/domain/local-date";

// Reads a line like "chem lab due friday 5pm ~40m" into an assignment:
// title "Chem lab", Chemistry, due Friday at 5:00 PM, about 40 minutes.
// Everything it recognises is shown back to the reader before saving, so a
// wrong guess is visible and easy to change.

export type QuickAdd = {
  title: string;
  due_date: string | null;
  due_time: string | null;
  course_id: string | null;
  kind: Kind;
  estimate_min: number | null;
};

const ESTIMATE = /(?:^|\s)[~≈]?(?:about\s+|for\s+)?(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/i;

const KINDS: [RegExp, Kind][] = [
  [/\b(test|exam|midterm|final)\b/i, "test"],
  [/\bquiz\b/i, "quiz"],
  [/\b(essay|paper|project|presentation)\b/i, "project"],
  [/^\s*read\b|\breading\b/i, "reading"],
];

function clean(s: string): string {
  return s
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,.:;–-]+|[\s,.:;–-]+$/g, "")
    .trim();
}

function capitalise(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function matchCourse(text: string, courses: Course[]): Course | null {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  for (const course of courses) {
    const code = course.code.toLowerCase();
    const nameWords = course.name.toLowerCase().match(/[a-z]+/g) ?? [];
    for (const word of words) {
      if (word === code) return course;
      if (word.length >= 3 && nameWords.some((nameWord) => nameWord.length >= 3 && nameWord.startsWith(word))) return course;
    }
  }
  return null;
}

export function parseQuickAdd(input: string, courses: Course[], now: Date): QuickAdd {
  let text = input.trim();

  // How long it will take.
  let estimate: number | null = null;
  const est = ESTIMATE.exec(text);
  if (est) {
    const value = Number(est[1]);
    const minutes = /^h/i.test(est[2]) ? value * 60 : value;
    if (minutes >= 1 && minutes <= 1440) {
      estimate = Math.round(minutes);
      text = text.slice(0, est.index) + " " + text.slice(est.index + est[0].length);
    }
  }

  // When it is due. Dates usually come last, so the last match wins.
  let dueDate: string | null = null;
  let dueTime: string | null = null;
  const results = chrono.parse(text, now, { forwardDate: true }).filter((r) => !/^\d+(?:\.\d+)?$/.test(r.text.trim()));
  const found = results.at(-1);
  if (found) {
    const when = found.start.date();
    dueDate = toISODate(when);
    dueTime = found.start.isCertain("hour") ? toISOTime(when) : null;
    const before = text.slice(0, found.index).replace(/\b(due|by|on|at|before)\s*$/i, "");
    const after = text.slice(found.index + found.text.length).replace(/^\s*(at|on)\b/i, "");
    text = `${before} ${after}`;
  }

  const title = capitalise(clean(text)) || capitalise(clean(input));
  const course = matchCourse(title, courses);
  const kind = KINDS.find(([pattern]) => pattern.test(title))?.[1] ?? "homework";

  return {
    title,
    due_date: dueDate,
    due_time: dueTime,
    course_id: course?.id ?? null,
    kind,
    estimate_min: estimate,
  };
}
