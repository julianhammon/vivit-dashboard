import { describe, expect, it } from "vitest";
import { EVERY_DAY, WEEKDAYS } from "@/lib/domain/habits";
import { doneShare, goalSeries, habitHistory, historyLevel, mondayOf, workoutsByWeek } from "@/lib/domain/level-up";
import { toISODate } from "@/lib/domain/local-date";

// Wednesday 18 November 2026, mid-afternoon.
const today = new Date(2026, 10, 18, 15, 0);

describe("weeks", () => {
  it("start on Monday", () => {
    expect(toISODate(mondayOf(today))).toBe("2026-11-16");
    expect(toISODate(mondayOf(new Date(2026, 10, 16, 8)))).toBe("2026-11-16");
    // Sunday belongs to the week before.
    expect(toISODate(mondayOf(new Date(2026, 10, 22, 23)))).toBe("2026-11-16");
  });

  it("count workouts and sets in each, this week last", () => {
    const at = (y: number, m: number, d: number) => new Date(y, m, d, 17).toISOString();
    const weeks = workoutsByWeek(
      [
        { started_at: at(2026, 10, 17), sets: 12 },
        { started_at: at(2026, 10, 16), sets: 10 },
        { started_at: at(2026, 10, 12), sets: 15 },
        // Too long ago for three weeks.
        { started_at: at(2026, 9, 20), sets: 9 },
      ],
      today,
      3,
    );
    expect(weeks).toEqual([
      { week: "2026-11-02", workouts: 0, sets: 0 },
      { week: "2026-11-09", workouts: 1, sets: 15 },
      { week: "2026-11-16", workouts: 2, sets: 22 },
    ]);
  });
});

describe("habit history", () => {
  const read = { days: EVERY_DAY, since: "2026-11-10", done: new Set(["2026-11-16", "2026-11-17", "2026-11-12"]) };
  const gym = { days: WEEKDAYS, since: "2026-11-01", done: new Set(["2026-11-16", "2026-11-14"]) };

  it("is a column of seven days for each week, Monday first, with nothing after today", () => {
    const grid = habitHistory([read], today, 2);
    expect(grid).toHaveLength(2);
    expect(grid[0][0]?.date).toBe("2026-11-09");
    expect(grid[1][2]?.date).toBe("2026-11-18");
    expect(grid[1].slice(3)).toEqual([null, null, null, null]);
  });

  it("counts the habits due and done each day, from the day each started", () => {
    const grid = habitHistory([read, gym], today, 2);
    // Monday 9 November: only the gym habit had started.
    expect(grid[0][0]).toEqual({ date: "2026-11-09", due: 1, done: 0 });
    // Saturday 14: reading was due; the gym is weekdays only, so its tick does not count.
    expect(grid[0][5]).toEqual({ date: "2026-11-14", due: 1, done: 0 });
    // Monday 16: both due, both done.
    expect(grid[1][0]).toEqual({ date: "2026-11-16", due: 2, done: 2 });
  });

  it("grades each day", () => {
    expect(historyLevel({ date: "x", due: 0, done: 0 })).toBeNull();
    expect(historyLevel({ date: "x", due: 3, done: 0 })).toBe(0);
    expect(historyLevel({ date: "x", due: 3, done: 1 })).toBe(1);
    expect(historyLevel({ date: "x", due: 4, done: 2 })).toBe(2);
    expect(historyLevel({ date: "x", due: 2, done: 2 })).toBe(3);
  });

  it("works out the share done, leaving out today while it is open", () => {
    const share = doneShare([read], today, 7);
    // 11 to 17 November: due all seven days, done on the 12th, 16th and 17th.
    expect(share).toEqual({ done: 3, due: 7, share: 3 / 7 });
    expect(doneShare([], today, 7)).toBeNull();
  });
});

describe("a goal's value over time", () => {
  it("keeps the last value of each day, oldest first", () => {
    const at = (d: number, h: number) => new Date(2026, 10, d, h).toISOString();
    expect(
      goalSeries([
        { value: 120, at: at(12, 18) },
        { value: 40, at: at(3, 9) },
        { value: 90, at: at(12, 9) },
      ]),
    ).toEqual([
      { day: "2026-11-03", value: 40 },
      { day: "2026-11-12", value: 120 },
    ]);
  });
});
