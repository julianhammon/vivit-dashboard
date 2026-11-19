"use client";

import { toast } from "sonner";
import { db, newRecord, now, saver, useLive } from "@/lib/data/db";
import type { Routine, RoutineExercise, Workout, WorkoutSet } from "@/lib/data/types";
import { byStart } from "@/lib/domain/workouts";

// Workouts, their sets and saved routines, on this device. Removing any of
// them marks it deleted rather than erasing it, so Undo can bring it back.

/** Workouts not removed, oldest first. */
export function useWorkouts() {
  return useLive(async () => {
    const rows = await db.workouts.filter((w) => !w.deleted_at).toArray();
    return rows.sort(byStart);
  });
}

/** Sets not removed. */
export function useWorkoutSets() {
  return useLive(() => db.workout_sets.filter((s) => !s.deleted_at).toArray());
}

/** Routines not removed, in their order. */
export function useRoutines() {
  return useLive(async () => {
    const rows = await db.routines.filter((r) => !r.deleted_at).toArray();
    return rows.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  });
}

export type WorkoutDraft = Pick<Workout, "id" | "name" | "started_at" | "routine_id">;

export function useStartWorkout() {
  return saver(async (w: WorkoutDraft) => {
    await db.workouts.add({ ...w, ended_at: null, notes: null, ...newRecord() });
  }, "Could not start the workout");
}

export type WorkoutPatch = Partial<Pick<Workout, "name" | "notes" | "ended_at" | "deleted_at" | "started_at">>;

export function useUpdateWorkout() {
  return saver(async ({ workout, patch }: { workout: Workout; patch: WorkoutPatch }) => {
    await db.workouts.update(workout.id, { ...patch, updated_at: now() });
  }, "Could not save the workout");
}

/** Deletes a workout, with a few seconds to undo. */
export function useDeleteWorkout() {
  const update = useUpdateWorkout();
  return (workout: Workout) => {
    update.mutate({ workout, patch: { deleted_at: now() } });
    toast("Workout deleted", { action: { label: "Undo", onClick: () => update.mutate({ workout, patch: { deleted_at: null } }) } });
  };
}

export type SetDraft = Pick<WorkoutSet, "id" | "workout_id" | "exercise" | "exercise_position" | "set_number" | "reps" | "weight_kg" | "done">;

/** Adds sets. A set removed before comes back under its own id, which is how Undo works. */
export function useAddSets() {
  return saver(async (sets: SetDraft[]) => {
    const stamp = now();
    await db.workout_sets.bulkPut(sets.map((s) => ({ ...s, duration_s: null, distance_m: null, ...newRecord(stamp) })));
  }, "Could not save the set");
}

export type SetPatch = Partial<Pick<WorkoutSet, "reps" | "weight_kg" | "done" | "exercise">>;

export function useUpdateSet() {
  return saver(async ({ set, patch }: { set: WorkoutSet; patch: SetPatch }) => {
    await db.workout_sets.update(set.id, { ...patch, updated_at: now() });
  }, "Could not save the set");
}

export function useRemoveSets() {
  return saver(async ({ ids }: { ids: string[] }) => {
    const stamp = now();
    await db.workout_sets.where("id").anyOf(ids).modify({ deleted_at: stamp, updated_at: stamp });
  }, "Could not remove that");
}

export type RoutineDraft = { id: string; name: string; exercises: RoutineExercise[] };

/** Saves a routine. A new one goes after the others. */
export function useSaveRoutine() {
  return saver(async (r: RoutineDraft) => {
    const existing = await db.routines.get(r.id);
    if (existing) {
      await db.routines.update(r.id, { name: r.name, exercises: r.exercises, deleted_at: null, updated_at: now() });
      return;
    }
    const last = await db.routines.orderBy("position").last();
    await db.routines.add({ ...r, position: (last?.position ?? -1) + 1, ...newRecord() });
  }, "Could not save the routine");
}

/** Removes a routine, with a few seconds to undo. Workouts started from it stay. */
export function useRemoveRoutine() {
  const save = saver(async ({ routine, deleted_at }: { routine: Routine; deleted_at: string | null }) => {
    await db.routines.update(routine.id, { deleted_at, updated_at: now() });
  }, "Could not remove the routine");
  return (routine: Routine) => {
    save.mutate({ routine, deleted_at: now() });
    toast(`Removed “${routine.name}”`, { action: { label: "Undo", onClick: () => save.mutate({ routine, deleted_at: null }) } });
  };
}
