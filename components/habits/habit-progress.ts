"use client";

import { useMemo } from "react";
import { useHabitChecks, useHabits } from "@/lib/data/habits";
import type { Habit } from "@/lib/data/types";
import { isDue, strength, streak, type Streak } from "@/lib/domain/habits";
import { toISODate } from "@/lib/domain/local-date";

export type HabitProgress = {
  habit: Habit;
  done: ReadonlySet<string>;
  streak: Streak;
  /** 0 to 1. */
  strength: number;
  since: string;
};

/** Every habit with its streak and strength as of `today`. Shared by the Habits view and Today. */
export function useHabitProgress(today: Date | null) {
  const habits = useHabits();
  const checks = useHabitChecks();

  const progress = useMemo((): HabitProgress[] => {
    if (!today || !habits.data) return [];
    const byHabit = new Map<string, Set<string>>();
    for (const c of checks.data ?? []) {
      let set = byHabit.get(c.habit_id);
      if (!set) byHabit.set(c.habit_id, (set = new Set()));
      set.add(c.checked_on);
    }
    return habits.data.map((habit) => {
      const done = byHabit.get(habit.id) ?? new Set<string>();
      const since = toISODate(new Date(habit.created_at));
      return {
        habit,
        done,
        since,
        streak: streak(habit.days, done, today, since),
        strength: strength(habit.days, done, today, since),
      };
    });
  }, [today, habits.data, checks.data]);

  const dueToday = today ? progress.filter((p) => isDue(p.habit.days, today)) : [];
  return {
    progress,
    dueToday,
    doneToday: dueToday.filter((p) => p.streak.doneToday).length,
    isPending: habits.isPending || checks.isPending,
    isError: habits.isError || checks.isError,
  };
}
