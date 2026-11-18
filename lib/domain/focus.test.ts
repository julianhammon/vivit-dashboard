import { describe, expect, it } from "vitest";
import {
  breakOnOffer,
  cleanLabel,
  endedLine,
  endedToday,
  endIsNews,
  endsAt,
  focusedMinutes,
  focusTotals,
  formatCountdown,
  formatMinutes,
  isRunning,
  latestSession,
  minutesBetween,
  ranItsCourse,
  remainingMs,
  watchedSession,
} from "@/lib/domain/focus";

const start = "2026-11-12T15:00:00.000Z";
const session = (over: Partial<{ minutes: number; stopped_at: string | null; kind: "focus" | "break"; started_at: string }> = {}) => ({
  started_at: start,
  minutes: 25,
  stopped_at: null,
  kind: "focus" as const,
  ...over,
});
const at = (minutes: number) => new Date(Date.parse(start) + minutes * 60_000);

describe("a focus session's clock", () => {
  it("runs from its start for its length, whatever the device did meanwhile", () => {
    expect(endsAt(session()).toISOString()).toBe("2026-11-12T15:25:00.000Z");
    expect(isRunning(session(), at(10))).toBe(true);
    expect(remainingMs(session(), at(10))).toBe(15 * 60_000);
    expect(isRunning(session(), at(25))).toBe(false);
    expect(remainingMs(session(), at(40))).toBe(0);
  });

  it("stops when stopped", () => {
    const stopped = session({ stopped_at: at(7).toISOString() });
    expect(isRunning(stopped, at(8))).toBe(false);
    expect(remainingMs(stopped, at(8))).toBe(0);
  });
});

describe("counting focus", () => {
  it("counts up to now, up to a stop, never past the length, and never breaks", () => {
    expect(focusedMinutes(session(), at(12.5))).toBe(12);
    expect(focusedMinutes(session({ stopped_at: at(7).toISOString() }), at(60))).toBe(7);
    expect(focusedMinutes(session(), at(90))).toBe(25);
    expect(focusedMinutes(session({ kind: "break", minutes: 5 }), at(30))).toBe(0);
  });

  it("adds up the sessions started within a day", () => {
    const sessions = [session(), session({ started_at: "2026-11-12T16:00:00.000Z", minutes: 50 }), session({ started_at: "2026-11-11T16:00:00.000Z" })];
    expect(minutesBetween(sessions, new Date("2026-11-12T00:00:00Z"), new Date("2026-11-13T00:00:00Z"), new Date("2026-11-12T20:00:00Z"))).toBe(75);
  });
});

// The same clock in the local time zone, for rules about days and times of day: Thursday, November 12, 2026, 4:00 PM.
const local = new Date(2026, 10, 12, 16, 0, 0);
const atLocal = (minutes: number) => new Date(local.getTime() + minutes * 60_000);
const made = (over: Partial<{ minutes: number; stopped_at: string | null; kind: "focus" | "break"; started_at: string; created_at: string }> = {}) => ({
  ...session({ started_at: local.toISOString() }),
  created_at: local.toISOString(),
  ...over,
});

describe("which session to watch", () => {
  it("is the one started last, and of two started in the same second, the one made last", () => {
    const first = made({ minutes: 25, stopped_at: local.toISOString() });
    const second = made({ kind: "break", minutes: 5, created_at: atLocal(0.01).toISOString() });
    expect(latestSession([second, first])).toBe(second);
    const later = made({ started_at: atLocal(30).toISOString(), created_at: atLocal(30).toISOString() });
    expect(latestSession([later, second, first])).toBe(later);
    expect(latestSession([])).toBeNull();
  });

  it("is watched while it runs and for two minutes after, but not once stopped or replaced", () => {
    const running = made();
    expect(watchedSession([running], atLocal(10))).toBe(running);
    expect(watchedSession([running], atLocal(26.5))).toBe(running);
    expect(watchedSession([running], atLocal(27.5))).toBeNull();
    expect(watchedSession([made({ stopped_at: atLocal(3).toISOString() })], atLocal(4))).toBeNull();
    // A stopped session started after it: nothing is running.
    const stoppedLater = made({ started_at: atLocal(1).toISOString(), created_at: atLocal(1).toISOString(), stopped_at: atLocal(2).toISOString() });
    expect(watchedSession([running, stoppedLater], atLocal(3))).toBeNull();
  });
});

describe("when time is up", () => {
  it("runs its course only when not stopped first", () => {
    expect(ranItsCourse(made(), atLocal(24.9))).toBe(false);
    expect(ranItsCourse(made(), atLocal(25))).toBe(true);
    expect(ranItsCourse(made({ stopped_at: atLocal(20).toISOString() }), atLocal(30))).toBe(false);
  });

  it("is news to a page that saw it running and notices soon after, not to one opened after it ended", () => {
    expect(endIsNews(made(), true, atLocal(25))).toBe(true);
    // A background tab's timer, held back a minute.
    expect(endIsNews(made(), true, atLocal(26))).toBe(true);
    // The phone was locked for a quarter of an hour.
    expect(endIsNews(made(), true, atLocal(40))).toBe(false);
    // The app was opened after it ended.
    expect(endIsNews(made(), false, atLocal(25.5))).toBe(false);
    expect(endIsNews(made(), true, atLocal(24))).toBe(false);
  });

  it("offers a break for ten minutes after a focus session runs its course, never after a break or a stop", () => {
    expect(breakOnOffer(made(), atLocal(24))).toBe(false);
    expect(breakOnOffer(made(), atLocal(25))).toBe(true);
    expect(breakOnOffer(made(), atLocal(34.9))).toBe(true);
    expect(breakOnOffer(made(), atLocal(35))).toBe(false);
    expect(breakOnOffer(made({ kind: "break", minutes: 5 }), atLocal(6))).toBe(false);
    expect(breakOnOffer(made({ stopped_at: atLocal(20).toISOString() }), atLocal(26))).toBe(false);
  });

  it("says when it ended, and whether that was today", () => {
    expect(endedLine(made())).toBe("Your 25-minute focus ended at 4:25 PM.");
    expect(endedLine(made({ kind: "break", minutes: 5 }))).toBe("Your 5-minute break ended at 4:05 PM.");
    expect(endedLine(made({ minutes: 30 }))).toBe("Your 30-minute focus ended at 4:30 PM.");
    expect(endedToday(made(), atLocal(60))).toBe(true);
    // 4:00 PM plus nine hours is past midnight.
    expect(endedToday(made(), atLocal(9 * 60))).toBe(false);
  });
});

describe("totals", () => {
  it("counts today, and the last seven days with today, from when each session started", () => {
    const sessions = [
      made({ minutes: 25 }),
      made({ started_at: atLocal(60).toISOString(), minutes: 50, stopped_at: atLocal(80).toISOString() }),
      made({ started_at: atLocal(-24 * 60).toISOString(), minutes: 15 }),
      made({ started_at: atLocal(-6 * 24 * 60).toISOString(), minutes: 25 }),
      made({ started_at: atLocal(-7 * 24 * 60).toISOString(), minutes: 50 }),
      made({ started_at: atLocal(90).toISOString(), kind: "break", minutes: 5 }),
    ];
    expect(focusTotals(sessions, atLocal(120))).toEqual({ today: 45, week: 85 });
    // Part way through a session, only the minutes so far.
    expect(focusTotals([made()], atLocal(12.5))).toEqual({ today: 12, week: 12 });
  });
});

describe("what a session is for", () => {
  it("tidies the text, keeps it short, and leaves nothing for blank", () => {
    expect(cleanLabel("  Biology   reading ")).toBe("Biology reading");
    expect(cleanLabel("   ")).toBeNull();
    expect(cleanLabel("x".repeat(200))).toHaveLength(80);
  });
});

describe("in words", () => {
  it("formats the countdown and totals", () => {
    expect(formatCountdown(25 * 60_000)).toBe("25:00");
    expect(formatCountdown(59_001)).toBe("1:00");
    expect(formatCountdown(3_723_000)).toBe("1:02:03");
    expect(formatMinutes(40)).toBe("40 min");
    expect(formatMinutes(75)).toBe("1 h 15 min");
    expect(formatMinutes(120)).toBe("2 h");
  });
});
