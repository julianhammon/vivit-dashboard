import { describe, expect, it } from "vitest";
import {
  addDays,
  dueLabel,
  formatDuration,
  formatLongDate,
  greeting,
  monthGrid,
  roundUpMinutes,
  startOfDay,
  todayOrTonight,
} from "./dates";

describe("greeting", () => {
  it("changes at 5 AM, noon and 5 PM", () => {
    expect(greeting(4)).toBe("Good evening.");
    expect(greeting(5)).toBe("Good morning.");
    expect(greeting(11)).toBe("Good morning.");
    expect(greeting(12)).toBe("Good afternoon.");
    expect(greeting(16)).toBe("Good afternoon.");
    expect(greeting(17)).toBe("Good evening.");
    expect(greeting(23)).toBe("Good evening.");
  });

  it("uses the name when there is one", () => {
    expect(greeting(9, "Julian")).toBe("Good morning, Julian.");
    expect(greeting(20, "")).toBe("Good evening.");
  });
});

describe("todayOrTonight", () => {
  it("says tonight from 5 PM until 5 AM", () => {
    expect(todayOrTonight(9)).toBe("today");
    expect(todayOrTonight(16)).toBe("today");
    expect(todayOrTonight(17)).toBe("tonight");
    expect(todayOrTonight(2)).toBe("tonight");
  });
});

describe("formatDuration", () => {
  it("drops the part that is zero", () => {
    expect(formatDuration(40)).toBe("40 min");
    expect(formatDuration(105)).toBe("1 h 45 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(0)).toBe("0 min");
  });
});

describe("dueLabel", () => {
  // Tuesday 10 November 2026
  const today = new Date(2026, 10, 10, 18, 42);

  it("counts overdue days", () => {
    expect(dueLabel(-1, today)).toBe("Overdue 1 day");
    expect(dueLabel(-3, today)).toBe("Overdue 3 days");
  });

  it("names today and tomorrow", () => {
    expect(dueLabel(0, today)).toBe("Today");
    expect(dueLabel(1, today)).toBe("Tomorrow");
  });

  it("uses the weekday inside a week and the date after that", () => {
    expect(dueLabel(2, today)).toBe("Thu");
    expect(dueLabel(6, today)).toBe("Mon");
    expect(dueLabel(7, today)).toBe("Nov 17");
    expect(dueLabel(25, today)).toBe("Dec 5");
  });
});

describe("monthGrid", () => {
  it("has no leading blanks when the month starts on a Sunday", () => {
    const cells = monthGrid(2026, 10); // November 2026
    expect(cells[0]).toBe(1);
    expect(cells).toHaveLength(30);
  });

  it("pads the days before the 1st", () => {
    const cells = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(cells.slice(0, 3)).toEqual([null, null, 1]);
    expect(cells.filter((c) => c !== null)).toHaveLength(31);
  });

  it("handles a leap February", () => {
    expect(monthGrid(2028, 1).filter((c) => c !== null)).toHaveLength(29);
  });
});

describe("date arithmetic", () => {
  it("adds days across a month boundary", () => {
    expect(addDays(new Date(2026, 10, 29), 3).getDate()).toBe(2);
    expect(addDays(new Date(2026, 10, 29), 3).getMonth()).toBe(11);
  });

  it("starts the day at midnight", () => {
    const d = startOfDay(new Date(2026, 10, 10, 18, 42, 31));
    expect([d.getHours(), d.getMinutes(), d.getSeconds()]).toEqual([0, 0, 0]);
  });

  it("rounds up to the step", () => {
    const d = roundUpMinutes(new Date(2026, 10, 10, 20, 51), 5);
    expect([d.getHours(), d.getMinutes()]).toEqual([20, 55]);
    const exact = roundUpMinutes(new Date(2026, 10, 10, 20, 55), 5);
    expect(exact.getMinutes()).toBe(55);
  });

  it("formats the long date", () => {
    expect(formatLongDate(new Date(2026, 10, 10))).toBe("Tuesday · November 10");
  });
});
