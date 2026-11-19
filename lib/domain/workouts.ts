import type { WorkoutSet } from "@/lib/data/types";
import { KG_PER_LB, type WeightUnit } from "@/lib/domain/units";

// Workouts: sets of an exercise, with reps and weight. Weights are stored in
// kilograms and shown in the unit the profile picks, rounded the way plates
// go on a bar.

export const EXERCISES = [
  "Bench press",
  "Incline bench press",
  "Squat",
  "Front squat",
  "Deadlift",
  "Romanian deadlift",
  "Overhead press",
  "Barbell row",
  "Dumbbell row",
  "Pull-up",
  "Chin-up",
  "Lat pulldown",
  "Seated cable row",
  "Push-up",
  "Dip",
  "Dumbbell bench press",
  "Dumbbell shoulder press",
  "Lateral raise",
  "Bicep curl",
  "Hammer curl",
  "Tricep pushdown",
  "Skull crusher",
  "Leg press",
  "Lunge",
  "Leg extension",
  "Leg curl",
  "Calf raise",
  "Hip thrust",
  "Plank",
  "Crunch",
  "Running",
  "Cycling",
  "Rowing",
  "Jump rope",
] as const;

/** "Morning workout", "Evening workout", by the hour it starts. */
export function defaultWorkoutName(hour: number): string {
  return hour < 12 ? "Morning workout" : hour < 17 ? "Afternoon workout" : "Evening workout";
}

/** A workout's name to show. Every workout gets one, but the database allows none. */
export function workoutName(w: { name: string | null }): string {
  return w.name?.trim() || "Workout";
}

/** Estimated one-rep max (Epley), from a set of 1 to 12 reps. Null outside that. */
export function e1rm(weightKg: number | null, reps: number | null): number | null {
  if (!weightKg || !reps || reps < 1 || reps > 12) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

export function setVolume(set: Pick<WorkoutSet, "reps" | "weight_kg" | "done">): number {
  return set.done && set.reps && set.weight_kg ? set.reps * set.weight_kg : 0;
}

/** Kilograms to the unit shown: pounds to the nearest half, kilograms to the nearest quarter. */
export function liftIn(kg: number, unit: WeightUnit): number {
  if (unit === "lb") return Math.round((kg / KG_PER_LB) * 2) / 2;
  return Math.round(kg * 4) / 4;
}

export function liftToKg(value: number, unit: WeightUnit): number {
  return unit === "lb" ? value * KG_PER_LB : value;
}

/** "135 lb", "62.5 kg". */
export function formatLift(kg: number, unit: WeightUnit): string {
  return `${liftIn(kg, unit).toLocaleString("en-US")} ${unit}`;
}

/** "12,450 lb" of total volume. */
export function formatVolume(kg: number, unit: WeightUnit): string {
  return `${Math.round(unit === "lb" ? kg / KG_PER_LB : kg).toLocaleString("en-US")} ${unit}`;
}

export type ExerciseBest = { exercise: string; best_weight_kg: number | null; best_e1rm_kg: number | null; best_reps: number | null; sets: number; last_done: string | null };

const key = (name: string) => name.trim().toLowerCase();

export function bestFor(bests: ExerciseBest[], exercise: string): ExerciseBest | undefined {
  return bests.find((b) => key(b.exercise) === key(exercise));
}

export type PrKind = "weight" | "e1rm" | "reps";

export const PR_LABEL: Record<PrKind, string> = { weight: "Heaviest yet", e1rm: "Best estimated max yet", reps: "Most reps yet" };

export type BestMap = Map<string, ExerciseBest>;

export function bestMap(bests: ExerciseBest[]): BestMap {
  return new Map(bests.map((b) => [key(b.exercise), b]));
}

type SetLike = Pick<WorkoutSet, "id" | "exercise" | "reps" | "weight_kg" | "done">;

const heavier = (a: SetLike, b: SetLike) => (b.weight_kg ?? 0) - (a.weight_kg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0);
const stronger = (a: SetLike, b: SetLike) => (e1rm(b.weight_kg, b.reps) ?? 0) - (e1rm(a.weight_kg, a.reps) ?? 0);

/**
 * A workout's records: for each exercise, its top set if that beats every
 * workout before it. A heavier weight first, then a better estimated max,
 * then, for sets without weight, more reps. The first time an exercise is
 * done there is nothing to beat, so it sets no record.
 */
export function workoutRecords(sets: SetLike[], before: BestMap): Map<string, PrKind> {
  const out = new Map<string, PrKind>();
  const byExercise = new Map<string, SetLike[]>();
  for (const s of sets) {
    if (!s.done || !s.reps) continue;
    const list = byExercise.get(key(s.exercise)) ?? [];
    list.push(s);
    byExercise.set(key(s.exercise), list);
  }
  for (const [k, list] of byExercise) {
    const best = before.get(k);
    if (!best) continue;
    const weighted = list.filter((s) => s.weight_kg);
    if (weighted.length) {
      const top = [...weighted].sort(heavier)[0];
      if (best.best_weight_kg !== null && (top.weight_kg ?? 0) > Number(best.best_weight_kg) + 0.01) {
        out.set(top.id, "weight");
        continue;
      }
      const strongest = [...weighted].sort(stronger)[0];
      const est = e1rm(strongest.weight_kg, strongest.reps);
      if (est !== null && best.best_e1rm_kg !== null && est > Number(best.best_e1rm_kg) + 0.01) out.set(strongest.id, "e1rm");
      continue;
    }
    const most = [...list].sort((a, b) => (b.reps ?? 0) - (a.reps ?? 0))[0];
    if (best.best_reps !== null && (most.reps ?? 0) > best.best_reps) out.set(most.id, "reps");
  }
  return out;
}

/** Adds a workout's finished sets to the bests. */
function absorb(map: BestMap, sets: SetLike[], day: string): void {
  for (const s of sets) {
    if (!s.done || !s.reps) continue;
    const k = key(s.exercise);
    const prev = map.get(k);
    const est = e1rm(s.weight_kg, s.reps);
    map.set(k, {
      exercise: s.exercise.trim(),
      best_weight_kg: s.weight_kg ? Math.max(Number(prev?.best_weight_kg ?? 0), s.weight_kg) : (prev?.best_weight_kg ?? null),
      best_e1rm_kg: est !== null ? Math.max(Number(prev?.best_e1rm_kg ?? 0), Math.round(est * 100) / 100) : (prev?.best_e1rm_kg ?? null),
      best_reps: Math.max(prev?.best_reps ?? 0, s.reps),
      sets: (prev?.sets ?? 0) + 1,
      last_done: prev?.last_done && prev.last_done > day ? prev.last_done : day,
    });
  }
}

/** What puts workouts in order: when each started, then when each was made. */
export type Started = { id: string; started_at: string; created_at?: string };

/**
 * Workouts in the order they happened. Two started in the same second (or
 * moved to the same time) still come in the order they were made, and then by
 * id, so the records never depend on chance.
 */
export function byStart(a: Started, b: Started): number {
  return a.started_at.localeCompare(b.started_at) || (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id);
}

export type RecordBook = {
  /** Set id: the record it set. */
  records: Map<string, PrKind>;
  /** Workout id: how many exercises set a record in it. */
  counts: Map<string, number>;
  /** Workout id: each exercise's best before that workout. */
  before: Map<string, BestMap>;
  /** Each exercise's best over everything, the most recently done first. */
  bests: ExerciseBest[];
};

/**
 * Goes through the workouts in the order they happened, from where things
 * stood before the first of them (`seed`), noting each record on the way.
 */
export function recordBook(
  seed: ExerciseBest[],
  workouts: Started[],
  sets: (SetLike & { workout_id: string })[],
  dayOf: (iso: string) => string,
): RecordBook {
  const running = bestMap(seed);
  const byWorkout = new Map<string, SetLike[]>();
  for (const s of sets) {
    const list = byWorkout.get(s.workout_id) ?? [];
    list.push(s);
    byWorkout.set(s.workout_id, list);
  }
  const records = new Map<string, PrKind>();
  const counts = new Map<string, number>();
  const before = new Map<string, BestMap>();
  for (const w of [...workouts].sort(byStart)) {
    const own = byWorkout.get(w.id) ?? [];
    const snapshot = new Map(running);
    before.set(w.id, snapshot);
    const found = workoutRecords(own, snapshot);
    for (const [id, kind] of found) records.set(id, kind);
    counts.set(w.id, found.size);
    absorb(running, own, dayOf(w.started_at));
  }
  const bests = [...running.values()].sort((a, b) => (b.last_done ?? "").localeCompare(a.last_done ?? "") || a.exercise.localeCompare(b.exercise));
  return { records, counts, before, bests };
}

/** An exercise's sets from the last workout before this one that had it, in order. Workouts newest first. */
export function lastTime<T extends SetLike & { set_number: number }>(
  exercise: string,
  workouts: Started[],
  setsByWorkout: Map<string, T[]>,
  current: Started | null,
): T[] {
  for (const w of workouts) {
    if (current && (w.id === current.id || byStart(w, current) > 0)) continue;
    const own = (setsByWorkout.get(w.id) ?? []).filter((s) => s.done && key(s.exercise) === key(exercise));
    if (own.length) return own.sort((a, b) => a.set_number - b.set_number);
  }
  return [];
}

/** A workout's sets, grouped by exercise in the order they come. */
export function groupSets<T extends Pick<WorkoutSet, "exercise" | "exercise_position" | "set_number">>(sets: T[]): { exercise: string; position: number; sets: T[] }[] {
  const groups = new Map<number, { exercise: string; position: number; sets: T[] }>();
  for (const set of [...sets].sort((a, b) => a.exercise_position - b.exercise_position || a.set_number - b.set_number)) {
    const group = groups.get(set.exercise_position) ?? { exercise: set.exercise, position: set.exercise_position, sets: [] };
    group.sets.push(set);
    groups.set(set.exercise_position, group);
  }
  return [...groups.values()];
}

export type WorkoutSummary = { exercises: number; sets: number; volumeKg: number; minutes: number | null };

export function summarize(workout: { started_at: string; ended_at: string | null }, sets: Pick<WorkoutSet, "exercise" | "reps" | "weight_kg" | "done">[]): WorkoutSummary {
  const done = sets.filter((s) => s.done);
  return {
    exercises: new Set(done.map((s) => key(s.exercise))).size,
    sets: done.length,
    volumeKg: done.reduce((sum, s) => sum + setVolume(s), 0),
    minutes: workout.ended_at ? Math.max(1, Math.round((Date.parse(workout.ended_at) - Date.parse(workout.started_at)) / 60_000)) : null,
  };
}

/** Matches typed text to exercise names: ones done before first, then the built-in list. */
export function suggestExercises(text: string, used: string[], limit = 6): string[] {
  const q = key(text);
  // The first spelling of a name wins, so your own comes before the built-in one.
  const seen = new Map<string, string>();
  for (const name of [...used, ...EXERCISES]) if (name.trim() && !seen.has(key(name))) seen.set(key(name), name.trim());
  const pool = [...seen.values()];
  if (!q) return pool.slice(0, limit);
  const starts = pool.filter((n) => key(n).startsWith(q));
  const contains = pool.filter((n) => !key(n).startsWith(q) && key(n).includes(q));
  return [...starts, ...contains].slice(0, limit);
}
