"use client";

import { toast } from "sonner";
import { db, newRecord, now, saver, useLive } from "@/lib/data/db";
import type { Habit } from "@/lib/data/types";

// Habits and the days each was done, saved on this device. Removing a habit
// keeps its history, so it can come back with its streak.

/** Habits still tracked, in their order. */
export function useHabits() {
  return useLive(async () => {
    const rows = await db.habits.filter((h) => !h.deleted_at).toArray();
    return rows.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  });
}

/** Every day any habit was done. Small: one row per habit per day. */
export function useHabitChecks() {
  return useLive(() => db.habit_checks.filter((c) => !c.deleted_at).toArray());
}

export function useAddHabit() {
  return saver(async (habit: { id: string; name: string; days: number; position: number }) => {
    await db.habits.add({ ...habit, ...newRecord() });
  }, "Could not save the habit");
}

type HabitPatch = Partial<Pick<Habit, "name" | "days" | "position" | "deleted_at">>;

export function useUpdateHabit() {
  return saver(async ({ habit, patch }: { habit: Habit; patch: HabitPatch }) => {
    await db.habits.update(habit.id, { ...patch, updated_at: now() });
  }, "Could not save the habit");
}

/** Stops tracking a habit, with a few seconds to undo. Its history is kept. */
export function useRemoveHabit() {
  const update = useUpdateHabit();
  return (habit: Habit) => {
    update.mutate({ habit, patch: { deleted_at: now() } });
    toast(`Removed “${habit.name}”`, {
      action: { label: "Undo", onClick: () => update.mutate({ habit, patch: { deleted_at: null } }) },
    });
  };
}

/** Marks a habit done or not done on a day. Not done keeps the row, marked deleted, so a sync can tell. */
export function useToggleCheck() {
  return saver(async ({ habitId, date, done }: { habitId: string; date: string; done: boolean }) => {
    if (done) {
      await db.habit_checks.put({ habit_id: habitId, checked_on: date, ...newRecord() });
    } else {
      const stamp = now();
      await db.habit_checks.update([habitId, date], { deleted_at: stamp, updated_at: stamp });
    }
  }, "Could not save that");
}
