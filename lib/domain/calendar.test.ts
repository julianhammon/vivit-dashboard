import { describe, expect, it } from "vitest";
import type { Assignment } from "@/lib/data/types";
import { countdownText, isTest, itemsByDay, minutesByDay, monthDays, testCountdowns, weekDays } from "@/lib/domain/calendar";

function item(over: Partial<Assignment>): Assignment {
  return {
    id: over.id ?? Math.random().toString(36).slice(2),
    course_id: null,
    title: "Work",
    notes: null,
    kind: "homework",
    due_date: null,
    due_time: null,
    estimate_min: null,
    status: "todo",
    completed_at: null,
    url: null,
    source: "local",
    external_id: null,
    read_only: false,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    deleted_at: null,
    ...over,
  };
}

describe("the days a view shows", () => {
  it("fills a month out to whole weeks, Sunday first", () => {
    // November 2026 starts on a Sunday and ends on a Monday.
    const days = monthDays(2026, 10);
    expect(days[0]).toEqual({ date: "2026-11-01", inMonth: true });
    expect(days.at(-1)).toEqual({ date: "2026-12-05", inMonth: false });
    expect(days.length % 7).toBe(0);
    expect(days.length).toBe(35);
  });

  it("starts on the Sunday before the 1st when the month starts mid-week", () => {
    // December 2026 starts on a Tuesday.
    const days = monthDays(2026, 11);
    expect(days[0]).toEqual({ date: "2026-11-29", inMonth: false });
    expect(days.find((d) => d.date === "2026-12-01")?.inMonth).toBe(true);
  });

  it("gives the week around a day, Sunday to Saturday", () => {
    expect(weekDays(new Date(2026, 10, 11))).toEqual(["2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"]);
  });
});

describe("what falls on each day", () => {
  const days = ["2026-11-11", "2026-11-12"];
  const items = [
    item({ id: "a", title: "Essay", due_date: "2026-11-11" }),
    item({ id: "b", title: "Bio test", kind: "test", due_date: "2026-11-11" }),
    item({ id: "c", title: "Lab", due_date: "2026-11-11", due_time: "09:00:00" }),
    item({ id: "d", title: "Removed", due_date: "2026-11-11", deleted_at: "2026-11-10T00:00:00Z" }),
    item({ id: "e", title: "Later", due_date: "2026-12-01" }),
    item({ id: "f", title: "Undated" }),
  ];

  it("puts timed work first, then tests, then the rest by title", () => {
    expect(itemsByDay(items, days).get("2026-11-11")?.map((a) => a.id)).toEqual(["c", "b", "a"]);
  });

  it("leaves out deleted, undated and out-of-range work", () => {
    const map = itemsByDay(items, days);
    expect([...map.values()].flat().map((a) => a.id)).not.toContain("d");
    expect(map.get("2026-11-12")).toEqual([]);
  });

  it("adds up the minutes of open work, with a default for no estimate", () => {
    const map = itemsByDay(
      [
        item({ due_date: "2026-11-11", estimate_min: 45 }),
        item({ due_date: "2026-11-11" }),
        item({ due_date: "2026-11-11", estimate_min: 60, status: "done" }),
      ],
      days,
    );
    expect(minutesByDay(map).get("2026-11-11")).toBe(75);
    expect(minutesByDay(map).get("2026-11-12")).toBe(0);
  });
});

describe("test countdowns", () => {
  const today = new Date(2026, 10, 11, 15, 0);

  it("lists open tests and quizzes, soonest first, with days to go", () => {
    const list = testCountdowns(
      [
        item({ id: "quiz", kind: "quiz", due_date: "2026-11-19" }),
        item({ id: "test", kind: "test", due_date: "2026-11-13" }),
        item({ id: "hw", kind: "homework", due_date: "2026-11-12" }),
        item({ id: "done", kind: "test", due_date: "2026-11-12", status: "done" }),
      ],
      today,
    );
    expect(list.map((c) => [c.item.id, c.days])).toEqual([
      ["test", 2],
      ["quiz", 8],
    ]);
  });

  it("keeps a test that has just passed, and drops ones far off", () => {
    const list = testCountdowns([item({ kind: "test", due_date: "2026-11-09" }), item({ kind: "test", due_date: "2027-06-01" })], today);
    expect(list.map((c) => c.days)).toEqual([-2]);
  });

  it("says the countdown in words", () => {
    expect(countdownText(0)).toBe("Today");
    expect(countdownText(1)).toBe("Tomorrow");
    expect(countdownText(5)).toBe("In 5 days");
    expect(countdownText(-2)).toBe("2 days ago");
    expect(isTest({ kind: "quiz" })).toBe(true);
  });
});
