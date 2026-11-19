import { describe, expect, it } from "vitest";
import type { SleepLog } from "@/lib/data/types";
import { averageSleep, formatSleep, minutesAsleep, nightBefore, recentNights, sleepProblem } from "@/lib/domain/sleep";

const log = (night: string, minutes: number): SleepLog => ({
  id: night,
  night,
  bed_at: "23:00",
  wake_at: "07:00",
  minutes,
  quality: null,
  source: "local",
  external_id: null,
  read_only: false,
  created_at: `${night}T23:00:00.000Z`,
  updated_at: `${night}T23:00:00.000Z`,
  deleted_at: null,
});

describe("how long a night was", () => {
  it("counts across midnight", () => {
    expect(minutesAsleep("23:30", "07:10")).toBe(460);
    expect(minutesAsleep("22:00", "06:00")).toBe(480);
  });

  it("counts a bedtime after midnight", () => {
    expect(minutesAsleep("00:45", "08:15")).toBe(450);
  });

  it("cannot read a time that is not one", () => {
    expect(minutesAsleep("25:00", "07:00")).toBeNull();
    expect(minutesAsleep("late", "07:00")).toBeNull();
  });

  it("flags times that are probably mistyped", () => {
    expect(sleepProblem(minutesAsleep("23:00", "23:10"))).toMatch(/half an hour/);
    expect(sleepProblem(minutesAsleep("07:00", "06:00"))).toMatch(/23h/);
    expect(sleepProblem(minutesAsleep("23:00", "07:00"))).toBeNull();
    expect(sleepProblem(null)).toMatch(/bed/);
  });

  it("is written in hours and minutes", () => {
    expect(formatSleep(460)).toBe("7h 40m");
    expect(formatSleep(480)).toBe("8h");
    expect(formatSleep(45)).toBe("45m");
  });
});

describe("recent nights", () => {
  const today = "2026-11-18";

  it("names last night by the day it began", () => {
    expect(nightBefore(today)).toBe("2026-11-17");
    expect(nightBefore("2026-12-01")).toBe("2026-11-30");
  });

  it("lists the nights oldest first, with gaps where none was logged", () => {
    const nights = recentNights([log("2026-11-17", 450), log("2026-11-15", 500)], today, 4);
    expect(nights.map((n) => n.night)).toEqual(["2026-11-14", "2026-11-15", "2026-11-16", "2026-11-17"]);
    expect(nights.map((n) => n.log?.minutes ?? null)).toEqual([null, 500, null, 450]);
  });

  it("averages only the nights logged, inside the window", () => {
    const logs = [log("2026-11-17", 420), log("2026-11-16", 480), log("2026-11-01", 600)];
    expect(averageSleep(logs, today, 7)).toEqual({ minutes: 450, logged: 2 });
    expect(averageSleep([log("2026-11-01", 600)], today, 7)).toBeNull();
  });
});
