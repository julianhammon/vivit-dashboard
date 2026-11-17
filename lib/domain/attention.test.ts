import { describe, expect, it } from "vitest";
import type { Assignment } from "@/lib/data/types";
import { attention, estimateOf, isOverdue, nextTest, suggestedOrder, workload } from "./attention";

// Tuesday 10 November 2026, 6:42 PM local.
const NOW = new Date(2026, 10, 10, 18, 42);

let n = 0;
function item(fields: Partial<Assignment>): Assignment {
  n += 1;
  return {
    id: `a${n}`,
    course_id: null,
    title: `Item ${n}`,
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
    created_at: `2026-11-01T00:00:0${n % 10}Z`,
    updated_at: "2026-11-01T00:00:00Z",
    deleted_at: null,
    ...fields,
  };
}

describe("attention", () => {
  it("puts yesterday's work in overdue", () => {
    const a = item({ due_date: "2026-11-09" });
    expect(attention([a], NOW).overdue).toEqual([a]);
  });

  it("keeps an untimed item due today in today until midnight", () => {
    const a = item({ due_date: "2026-11-10" });
    expect(attention([a], NOW).today).toEqual([a]);
    expect(isOverdue(a, new Date(2026, 10, 10, 23, 59))).toBe(false);
    expect(isOverdue(a, new Date(2026, 10, 11, 0, 0))).toBe(true);
  });

  it("makes a timed item overdue once its time passes", () => {
    const passed = item({ due_date: "2026-11-10", due_time: "17:00:00" });
    const later = item({ due_date: "2026-11-10", due_time: "23:59:00" });
    const groups = attention([passed, later], NOW);
    expect(groups.overdue).toEqual([passed]);
    expect(groups.today).toEqual([later]);
  });

  it("splits the future at seven days", () => {
    const tomorrow = item({ due_date: "2026-11-11" });
    const seventh = item({ due_date: "2026-11-17" });
    const eighth = item({ due_date: "2026-11-18" });
    const groups = attention([eighth, seventh, tomorrow], NOW);
    expect(groups.upcoming).toEqual([tomorrow, seventh]);
    expect(groups.later).toEqual([eighth]);
  });

  it("orders timed items before untimed ones on the same day", () => {
    const untimed = item({ due_date: "2026-11-12" });
    const late = item({ due_date: "2026-11-12", due_time: "21:00:00" });
    const early = item({ due_date: "2026-11-12", due_time: "08:00:00" });
    expect(attention([untimed, late, early], NOW).upcoming).toEqual([early, late, untimed]);
  });

  it("ignores deleted items and leaves undated ones aside", () => {
    const gone = item({ due_date: "2026-11-09", deleted_at: "2026-11-10T00:00:00Z" });
    const undated = item({});
    const groups = attention([gone, undated], NOW);
    expect(groups.overdue).toEqual([]);
    expect(groups.undated).toEqual([undated]);
  });

  it("counts only items finished today as done today", () => {
    const today = item({ status: "done", completed_at: new Date(2026, 10, 10, 9, 0).toISOString() });
    const earlier = item({ status: "done", completed_at: new Date(2026, 10, 8, 9, 0).toISOString() });
    const groups = attention([today, earlier], NOW);
    expect(groups.doneToday).toEqual([today]);
    expect(groups.overdue).toEqual([]);
  });
});

describe("workload", () => {
  it("adds estimates by day and folds overdue work into today", () => {
    const items = [
      item({ due_date: "2026-11-08", estimate_min: 40 }),
      item({ due_date: "2026-11-10", estimate_min: 35 }),
      item({ due_date: "2026-11-12", estimate_min: 120 }),
      item({ due_date: "2026-11-12" }),
      item({ due_date: "2026-11-30", estimate_min: 60 }),
      item({ due_date: "2026-11-11", estimate_min: 50, status: "done" }),
    ];
    expect(workload(items, NOW)).toEqual([75, 0, 150, 0, 0, 0, 0]);
  });
});

describe("estimateOf", () => {
  it("reports items without an estimate instead of guessing", () => {
    expect(estimateOf([item({ estimate_min: 40 }), item({}), item({ estimate_min: 20 })])).toEqual({
      minutes: 60,
      missing: 1,
    });
  });
});

describe("nextTest", () => {
  it("finds the soonest test or quiz that is still ahead", () => {
    const past = item({ kind: "test", due_date: "2026-11-09" });
    const essay = item({ kind: "project", due_date: "2026-11-11" });
    const quiz = item({ kind: "quiz", due_date: "2026-11-16" });
    const test = item({ kind: "test", due_date: "2026-11-13" });
    expect(nextTest([past, essay, quiz, test], NOW)).toBe(test);
  });

  it("returns null when there is none", () => {
    expect(nextTest([item({ due_date: "2026-11-12" })], NOW)).toBeNull();
  });
});

describe("suggestedOrder", () => {
  it("does overdue work first, shortest first, then today's by time", () => {
    const longOverdue = item({ due_date: "2026-11-08", estimate_min: 90 });
    const shortOverdue = item({ due_date: "2026-11-09", estimate_min: 20 });
    const timed = item({ due_date: "2026-11-10", due_time: "23:59:00", estimate_min: 60 });
    const untimed = item({ due_date: "2026-11-10", estimate_min: 15 });
    const groups = attention([longOverdue, shortOverdue, timed, untimed], NOW);
    expect(suggestedOrder(groups)).toEqual([shortOverdue, longOverdue, timed, untimed]);
  });
});
