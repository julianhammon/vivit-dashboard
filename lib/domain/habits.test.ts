import { describe, expect, it } from "vitest";
import { EVERY_DAY, STRENGTH_STEP, WEEKDAYS, describeDays, isDue, recentDays, strength, streak, streaksAtRisk } from "@/lib/domain/habits";

// Tuesday 10 November 2026.
const today = new Date(2026, 10, 10, 15, 0);
const MWF = 0b0101010;

const set = (...days: string[]) => new Set(days);

describe("which days a habit is due", () => {
  it("reads the weekday bits", () => {
    expect(isDue(EVERY_DAY, today)).toBe(true);
    expect(isDue(MWF, today)).toBe(false);
    expect(isDue(MWF, new Date(2026, 10, 9))).toBe(true);
  });

  it("describes the pattern in words", () => {
    expect(describeDays(EVERY_DAY)).toBe("Every day");
    expect(describeDays(WEEKDAYS)).toBe("Weekdays");
    expect(describeDays(MWF)).toBe("Mon, Wed, Fri");
  });
});

describe("streaks", () => {
  it("counts days done in a row, today included", () => {
    const s = streak(EVERY_DAY, set("2026-11-10", "2026-11-09", "2026-11-08"), today, "2026-11-01");
    expect(s).toMatchObject({ count: 3, doneToday: true, atRisk: false });
  });

  it("keeps the streak while today is still open, and flags it", () => {
    const s = streak(EVERY_DAY, set("2026-11-09", "2026-11-08"), today, "2026-11-01");
    expect(s).toMatchObject({ count: 2, doneToday: false, atRisk: true });
  });

  it("is broken by a missed day", () => {
    expect(streak(EVERY_DAY, set("2026-11-10", "2026-11-08"), today, "2026-11-01").count).toBe(1);
  });

  it("skips days the habit is not due", () => {
    // Mon 9, Fri 6, Wed 4 done; Tuesday (today) and the weekend are not due.
    const s = streak(MWF, set("2026-11-09", "2026-11-06", "2026-11-04"), today, "2026-11-01");
    expect(s).toMatchObject({ count: 3, dueToday: false, atRisk: false });
  });

  it("stops at the day the habit started", () => {
    expect(streak(EVERY_DAY, set("2026-11-10", "2026-11-09"), today, "2026-11-09").count).toBe(2);
  });
});

describe("streaks at risk, for Needs attention", () => {
  const habit = (name: string, days: number, done: string[]) => ({ name, streak: streak(days, set(...done), today, "2026-11-01") });

  it("lists a streak that breaks if today is missed, longest first", () => {
    const list = streaksAtRisk([
      habit("Two days", EVERY_DAY, ["2026-11-09", "2026-11-08"]),
      habit("Four days", EVERY_DAY, ["2026-11-09", "2026-11-08", "2026-11-07", "2026-11-06"]),
    ]);
    expect(list.map((h) => h.name)).toEqual(["Four days", "Two days"]);
  });

  it("leaves out a habit done today, one not due today, and a streak of one", () => {
    const list = streaksAtRisk([
      habit("Done today", EVERY_DAY, ["2026-11-10", "2026-11-09", "2026-11-08"]),
      habit("Not due on Tuesdays", MWF, ["2026-11-09", "2026-11-06", "2026-11-04"]),
      habit("Only yesterday", EVERY_DAY, ["2026-11-09"]),
    ]);
    expect(list).toEqual([]);
  });
});

describe("strength", () => {
  it("builds up slowly and reaches half in thirteen days", () => {
    const days = recentDays(today, 13).map((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
    expect(strength(EVERY_DAY, new Set(days), today, days[0])).toBeCloseTo(0.5, 6);
  });

  it("is only dented by one missed day", () => {
    const done = set("2026-11-05", "2026-11-06", "2026-11-07", "2026-11-09", "2026-11-10");
    const withMiss = strength(EVERY_DAY, done, today, "2026-11-05");
    const perfect = strength(EVERY_DAY, set(...done, "2026-11-08"), today, "2026-11-05");
    expect(withMiss).toBeGreaterThan(0.6 * perfect);
    expect(withMiss).toBeLessThan(perfect);
  });

  it("does not count today against it until it is over", () => {
    const before = strength(EVERY_DAY, set("2026-11-09"), today, "2026-11-09");
    expect(before).toBeCloseTo(STRENGTH_STEP, 6);
  });
});

describe("recent days", () => {
  it("lists the last days, oldest first, ending today", () => {
    const days = recentDays(today, 3);
    expect(days.map((d) => d.getDate())).toEqual([8, 9, 10]);
  });
});
