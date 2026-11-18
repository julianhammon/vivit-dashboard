import { describe, expect, it, vi } from "vitest";
import type { SnapAssignment } from "@/lib/assistant/protocol";

vi.mock("server-only", () => ({}));
const { daysFrom, dueWords, groupHomework } = await import("@/lib/assistant/tools");

const item = (id: string, due_date: string | null, due_time: string | null = null, status: SnapAssignment["status"] = "todo"): SnapAssignment => ({
  id,
  title: id,
  course: null,
  kind: "homework",
  due_date,
  due_time,
  estimate_min: null,
  status,
  notes: null,
});

// Tuesday 17 November 2026, 6:40 PM on the student's clock.
const ctx = { today: "2026-11-17", time: "18:40" };

describe("the assistant's view of the homework", () => {
  it("groups it the way Needs attention does, on the student's own clock", () => {
    const g = groupHomework(
      [
        item("yesterday", "2026-11-16"),
        item("earlier today", "2026-11-17", "08:00"),
        item("tonight", "2026-11-17", "23:59"),
        item("end of today", "2026-11-17"),
        item("friday", "2026-11-20"),
        item("in a week", "2026-11-24"),
        item("next month", "2026-12-10"),
        item("whenever", null),
        item("finished", "2026-11-16", null, "done"),
      ],
      ctx,
    );
    expect(g.overdue.map((a) => a.id)).toEqual(["yesterday", "earlier today"]);
    expect(g.due_today.map((a) => a.id)).toEqual(["tonight", "end of today"]);
    expect(g.next_7_days.map((a) => a.id)).toEqual(["friday", "in a week"]);
    expect(g.later.map((a) => a.id)).toEqual(["next month"]);
    expect(g.no_date.map((a) => a.id)).toEqual(["whenever"]);
    expect(g.done_recently.map((a) => a.id)).toEqual(["finished"]);
  });

  it("counts days across a month end", () => {
    expect(daysFrom("2026-11-30", "2026-12-01")).toBe(1);
    expect(daysFrom("2026-11-17", "2026-11-16")).toBe(-1);
  });

  it("writes a due date the way people say it", () => {
    expect(dueWords("2026-11-20", "17:00")).toBe("Fri, Nov 20 at 5:00 PM");
    expect(dueWords("2026-11-20", null)).toBe("Fri, Nov 20");
    expect(dueWords(null, "17:00")).toBeNull();
  });
});
