"use client";

import { useGoalSteps, useGoals } from "@/lib/data/goals";
import type { Goal, GoalStep } from "@/lib/data/types";
import { daysLeft, goalProgress, pace, type GoalContext, type GoalProgress, type Pace } from "@/lib/domain/goals";
import { toISODate } from "@/lib/domain/local-date";

// Long-term goals and how far along each is: a number kept by hand, or steps
// ticked off. Body weight and lift goals arrive with Level Up (Milestone 7),
// which brings the weigh-ins and workouts they follow.

export type GoalStats = { goal: Goal; steps: GoalStep[]; progress: GoalProgress; pace: Pace | null; daysLeft: number | null };

export function useGoalData(now: Date | null) {
  const goals = useGoals();
  const steps = useGoalSteps();

  const ready = Boolean(now) && !goals.isPending && !steps.isPending;
  const today = now ? toISODate(now) : "";
  const ctx: GoalContext = { weightKg: null, liftKg: () => null, steps: steps.data ?? [] };
  const all: GoalStats[] = (goals.data ?? []).map((goal) => {
    const progress = goalProgress(goal, ctx);
    return {
      goal,
      steps: ctx.steps.filter((s) => s.goal_id === goal.id),
      progress,
      pace: today && !progress.done ? pace(goal, progress.fraction, today) : null,
      daysLeft: goal.deadline && today ? daysLeft(goal.deadline, today) : null,
    };
  });
  // Soonest deadline first; goals without one after.
  const going = all.filter((g) => !g.goal.achieved_at).sort((a, b) => (a.goal.deadline ?? "9999").localeCompare(b.goal.deadline ?? "9999") || a.goal.created_at.localeCompare(b.goal.created_at));
  const reached = all.filter((g) => g.goal.achieved_at).sort((a, b) => (b.goal.achieved_at ?? "").localeCompare(a.goal.achieved_at ?? ""));
  return { ready, today, ctx, all, going, reached };
}

export type GoalData = ReturnType<typeof useGoalData>;

/** A number goal's value in words: "12 books", "3.5 miles". */
export function goalValue(goal: Pick<Goal, "unit">, value: number | null): string {
  if (value === null) return "—";
  const n = Math.round(value * 100) / 100;
  return `${n.toLocaleString("en-US")}${goal.unit ? ` ${goal.unit}` : ""}`;
}

export const PACE_TEXT: Record<Pace, string> = { ahead: "Ahead", "on track": "On track", behind: "Behind" };

export function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}
