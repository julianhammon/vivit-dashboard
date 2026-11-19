"use client";

import { useMemo } from "react";
import { useGoalEntries, useGoalSteps, useGoals } from "@/lib/data/goals";
import type { Goal, GoalEntry, GoalStep } from "@/lib/data/types";
import { daysLeft, goalProgress, pace, type GoalContext, type GoalProgress, type Pace } from "@/lib/domain/goals";
import { goalSeries, type GoalPoint } from "@/lib/domain/level-up";
import { toISODate } from "@/lib/domain/local-date";
import type { WeightUnit } from "@/lib/domain/units";
import { bestFor } from "@/lib/domain/workouts";
import { useWorkoutData } from "@/lib/workouts/use-workouts";

// Long-term goals and how far along each is: a number or money kept up to
// date by hand, steps ticked off, or a lift, which follows the workouts. Each
// goal kept by hand carries its value over time, for its chart.

export type GoalStats = {
  goal: Goal;
  steps: GoalStep[];
  progress: GoalProgress;
  pace: Pace | null;
  daysLeft: number | null;
  /** The value at the end of each day it changed. */
  series: GoalPoint[];
  /** How lifts are shown. */
  unit: WeightUnit;
};

export function useGoalData(now: Date | null) {
  const goals = useGoals();
  const steps = useGoalSteps();
  const entries = useGoalEntries();
  const workouts = useWorkoutData(now);

  const ready = Boolean(now) && !goals.isPending && !steps.isPending && !entries.isPending && workouts.ready;
  const today = now ? toISODate(now) : "";
  const unit = workouts.unit;
  const ctx: GoalContext = {
    weightKg: null,
    liftKg: (exercise) => {
      const best = bestFor(workouts.book.bests, exercise)?.best_weight_kg;
      return best === null || best === undefined ? null : Number(best);
    },
    steps: steps.data ?? [],
  };
  const entriesByGoal = useMemo(() => {
    const out = new Map<string, GoalEntry[]>();
    for (const e of entries.data ?? []) {
      const list = out.get(e.goal_id) ?? [];
      list.push(e);
      out.set(e.goal_id, list);
    }
    return out;
  }, [entries.data]);
  const all: GoalStats[] = (goals.data ?? []).map((goal) => {
    const progress = goalProgress(goal, ctx);
    return {
      goal,
      steps: ctx.steps.filter((s) => s.goal_id === goal.id),
      progress,
      pace: today && !progress.done ? pace(goal, progress.fraction, today) : null,
      daysLeft: goal.deadline && today ? daysLeft(goal.deadline, today) : null,
      series: goalSeries(entriesByGoal.get(goal.id) ?? []),
      unit,
    };
  });
  // Soonest deadline first; goals without one after.
  const going = all.filter((g) => !g.goal.achieved_at).sort((a, b) => (a.goal.deadline ?? "9999").localeCompare(b.goal.deadline ?? "9999") || a.goal.created_at.localeCompare(b.goal.created_at));
  const reached = all.filter((g) => g.goal.achieved_at).sort((a, b) => (b.goal.achieved_at ?? "").localeCompare(a.goal.achieved_at ?? ""));
  return { ready, today, unit, used: workouts.used, ctx, all, going, reached };
}

export type GoalData = ReturnType<typeof useGoalData>;

export const PACE_TEXT: Record<Pace, string> = { ahead: "Ahead", "on track": "On track", behind: "Behind" };

export function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}
