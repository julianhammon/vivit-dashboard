import { describe, expect, it } from "vitest";
import type { Goal, GoalStep } from "@/lib/data/types";
import { daysLeft, goalProgress, pace } from "@/lib/domain/goals";

const record = (stamp: string) => ({ source: "local", external_id: null, read_only: false, created_at: stamp, updated_at: stamp, deleted_at: null });

const goal = (over: Partial<Goal>): Goal => ({
  id: "g",
  title: "Goal",
  measure: "number",
  exercise: null,
  unit: null,
  start_value: null,
  target_value: null,
  current_value: null,
  deadline: null,
  note: null,
  achieved_at: null,
  ...record("2026-11-01T12:00:00Z"),
  ...over,
});

const step = (done: boolean): GoalStep => ({
  id: Math.random().toString(),
  goal_id: "g",
  title: "Step",
  position: 0,
  done_at: done ? "2026-11-05T00:00:00Z" : null,
  ...record("2026-11-01T00:00:00Z"),
});
const ctx = (over: Partial<{ weightKg: number | null; lift: number | null; steps: GoalStep[] }> = {}) => ({
  weightKg: over.weightKg ?? null,
  liftKg: () => over.lift ?? null,
  steps: over.steps ?? [],
});

describe("goal progress", () => {
  it("measures losing weight from where it started", () => {
    const p = goalProgress(goal({ measure: "weight", start_value: 90, target_value: 80 }), ctx({ weightKg: 85 }));
    expect(p.fraction).toBeCloseTo(0.5);
    expect(p.done).toBe(false);
    expect(goalProgress(goal({ measure: "weight", start_value: 90, target_value: 80 }), ctx({ weightKg: 79.5 })).done).toBe(true);
  });

  it("measures a lift from zero unless a start is given", () => {
    expect(goalProgress(goal({ measure: "lift", exercise: "Bench press", target_value: 100 }), ctx({ lift: 75 })).fraction).toBe(0.75);
    expect(goalProgress(goal({ measure: "lift", exercise: "Bench press", start_value: 60, target_value: 100 }), ctx({ lift: 80 })).fraction).toBe(0.5);
  });

  it("uses the number kept by hand, and steps ticked off", () => {
    expect(goalProgress(goal({ measure: "number", target_value: 20, current_value: 5 }), ctx()).fraction).toBe(0.25);
    const steps = goalProgress(goal({ measure: "steps" }), ctx({ steps: [step(true), step(false), step(true), step(false)] }));
    expect(steps).toMatchObject({ current: 2, fraction: 0.5, done: false });
    expect(goalProgress(goal({ measure: "steps" }), ctx()).done).toBe(false);
  });

  it("has no progress until there is something to measure", () => {
    expect(goalProgress(goal({ measure: "weight", target_value: 80 }), ctx()).fraction).toBe(0);
  });
});

describe("pace against the deadline", () => {
  const g = goal({ deadline: "2026-12-01" });

  it("is on track when progress keeps up with the time gone by", () => {
    // 15 of 30 days gone.
    expect(pace(g, 0.5, "2026-11-16")).toBe("on track");
    expect(pace(g, 0.8, "2026-11-16")).toBe("ahead");
    expect(pace(g, 0.1, "2026-11-16")).toBe("behind");
  });

  it("has nothing to say without a deadline", () => {
    expect(pace(goal({}), 0.5, "2026-11-16")).toBeNull();
    expect(daysLeft("2026-12-01", "2026-11-16")).toBe(15);
  });
});
