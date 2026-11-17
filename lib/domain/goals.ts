import type { Goal, GoalStep } from "@/lib/data/types";

// Long-term goals and how far along each one is. A goal measures body
// weight, a lift's heaviest weight, a number kept up to date by hand, or
// steps ticked off. With a deadline, it is on track when progress keeps up
// with the time gone by.

export type GoalContext = {
  /** Today's trend weight, kg. */
  weightKg: number | null;
  /** The heaviest weight lifted for an exercise, kg. */
  liftKg: (exercise: string) => number | null;
  steps: GoalStep[];
};

export type GoalProgress = { current: number | null; fraction: number; done: boolean };

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function goalProgress(goal: Goal, ctx: GoalContext): GoalProgress {
  const steps = ctx.steps.filter((s) => s.goal_id === goal.id);
  if (goal.measure === "steps") {
    const done = steps.filter((s) => s.done_at).length;
    const fraction = steps.length ? done / steps.length : 0;
    return { current: done, fraction, done: steps.length > 0 && done === steps.length };
  }
  const current = goal.measure === "weight" ? ctx.weightKg : goal.measure === "lift" ? (goal.exercise ? ctx.liftKg(goal.exercise) : null) : goal.current_value === null ? null : Number(goal.current_value);
  const start = goal.start_value === null ? null : Number(goal.start_value);
  const target = goal.target_value === null ? null : Number(goal.target_value);
  if (current === null || target === null) return { current, fraction: 0, done: false };
  // A lift or a count starts from zero unless told otherwise.
  const from = start ?? (goal.measure === "weight" ? current : 0);
  if (from === target) return { current, fraction: 1, done: true };
  const fraction = clamp((current - from) / (target - from));
  const done = target > from ? current >= target : current <= target;
  return { current, fraction: done ? 1 : fraction, done };
}

/** Days left until a deadline, from today, both "YYYY-MM-DD". */
export function daysLeft(deadline: string, today: string): number {
  return Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export type Pace = "ahead" | "on track" | "behind";

/** Against a straight line from when the goal was set to its deadline. Null without a deadline. */
export function pace(goal: Pick<Goal, "created_at" | "deadline">, fraction: number, today: string): Pace | null {
  if (!goal.deadline) return null;
  const start = Date.parse(goal.created_at.slice(0, 10) + "T00:00:00Z");
  const end = Date.parse(`${goal.deadline}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  if (end <= start) return fraction >= 1 ? "on track" : "behind";
  const expected = clamp((now - start) / (end - start));
  if (fraction >= expected + 0.1) return "ahead";
  if (fraction >= expected - 0.1) return "on track";
  return "behind";
}
