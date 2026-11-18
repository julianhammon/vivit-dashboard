"use client";

import { toast } from "sonner";
import { db, newRecord, now, saver, useLive } from "@/lib/data/db";
import type { Goal, GoalStep } from "@/lib/data/types";

// Long-term goals and their steps, saved on this device. Removing either
// marks it deleted rather than erasing it, like homework.

/** Goals not removed, in the order they were set. */
export function useGoals() {
  return useLive(async () => {
    const rows = await db.goals.filter((g) => !g.deleted_at).toArray();
    return rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
  });
}

/** Steps not removed, in their order. */
export function useGoalSteps() {
  return useLive(async () => {
    const rows = await db.goal_steps.filter((s) => !s.deleted_at).toArray();
    return rows.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  });
}

export type GoalDraft = Pick<Goal, "id" | "title" | "measure" | "exercise" | "unit" | "start_value" | "target_value" | "current_value" | "deadline" | "note">;

export function useAddGoal() {
  return saver(async (goal: GoalDraft) => {
    await db.goals.add({ ...goal, achieved_at: null, ...newRecord() });
  }, "Could not save the goal");
}

export type GoalPatch = Partial<Omit<GoalDraft, "id"> & { achieved_at: string | null; deleted_at: string | null }>;

export function useUpdateGoal() {
  return saver(async ({ goal, patch }: { goal: Goal; patch: GoalPatch }) => {
    await db.goals.update(goal.id, { ...patch, updated_at: now() });
  }, "Could not save the goal");
}

/** Removes a goal, with a few seconds to undo. */
export function useRemoveGoal() {
  const update = useUpdateGoal();
  return (goal: Goal) => {
    update.mutate({ goal, patch: { deleted_at: now() } });
    toast(`Removed “${goal.title}”`, { action: { label: "Undo", onClick: () => update.mutate({ goal, patch: { deleted_at: null } }) } });
  };
}

export function useAddSteps() {
  return saver(async (steps: Pick<GoalStep, "id" | "goal_id" | "title" | "position">[]) => {
    const stamp = now();
    await db.goal_steps.bulkAdd(steps.map((s) => ({ ...s, done_at: null, ...newRecord(stamp) })));
  }, "Could not save the step");
}

export function useUpdateStep() {
  return saver(async ({ step, patch }: { step: GoalStep; patch: Partial<Pick<GoalStep, "title" | "done_at">> }) => {
    await db.goal_steps.update(step.id, { ...patch, updated_at: now() });
  }, "Could not save the step");
}

export function useRemoveStep() {
  return saver(async ({ id }: { id: string }) => {
    const stamp = now();
    await db.goal_steps.update(id, { deleted_at: stamp, updated_at: stamp });
  }, "Could not remove the step");
}
