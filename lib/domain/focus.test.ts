import { describe, expect, it } from "vitest";
import { endsAt, focusedMinutes, formatCountdown, formatMinutes, isRunning, minutesBetween, remainingMs } from "@/lib/domain/focus";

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
