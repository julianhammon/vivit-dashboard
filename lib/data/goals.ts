"use client";

import { toast } from "sonner";
import { db, newRecord, now, saver, useLive } from "@/lib/data/db";
import type { Goal, GoalEntry, GoalStep } from "@/lib/data/types";

// Long-term goals and their steps, saved on this device. Removing either
// marks it deleted rather than erasing it, like homework. Each change to a
// goal's value is kept as an entry, so its progress can be charted.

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

/** Each change to a goal's value, oldest first. */
export function useGoalEntries() {
  return useLive(async () => {
    const rows = await db.goal_entries.filter((e) => !e.deleted_at).toArray();
    return rows.sort((a, b) => a.at.localeCompare(b.at));
  });
}

function entry(goalId: string, value: number, at: string): GoalEntry {
  return { id: crypto.randomUUID(), goal_id: goalId, value, at, ...newRecord() };
}

export type GoalDraft = Pick<Goal, "id" | "title" | "measure" | "exercise" | "unit" | "start_value" | "target_value" | "current_value" | "deadline" | "note">;

export function useAddGoal() {
  return saver(async (goal: GoalDraft) => {
    const stamp = now();
    await db.transaction("rw", db.goals, db.goal_entries, async () => {
      await db.goals.add({ ...goal, achieved_at: null, ...newRecord(stamp) });
      if (goal.current_value !== null) await db.goal_entries.add(entry(goal.id, Number(goal.current_value), stamp));
    });
  }, "Could not save the goal");
}

export type GoalPatch = Partial<Omit<GoalDraft, "id"> & { achieved_at: string | null; deleted_at: string | null }>;

/**
 * Saves a change to a goal. A new value is also kept as an entry. A goal set
 * before values were kept gets its old value first, at the time it was last
 * saved, so its chart starts from something true.
 */
export function useUpdateGoal() {
  return saver(async ({ goal, patch }: { goal: Goal; patch: GoalPatch }) => {
    const stamp = now();
    await db.transaction("rw", db.goals, db.goal_entries, async () => {
      const saved = (await db.goals.get(goal.id)) ?? goal;
      const next = patch.current_value;
      const before = saved.current_value === null ? null : Number(saved.current_value);
      if (next !== undefined && next !== null && Number(next) !== before) {
        const kept = await db.goal_entries.where("goal_id").equals(goal.id).count();
        if (kept === 0 && before !== null) await db.goal_entries.add(entry(goal.id, before, saved.updated_at));
        await db.goal_entries.add(entry(goal.id, Number(next), stamp));
      }
      await db.goals.update(goal.id, { ...patch, updated_at: stamp });
    });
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
