"use client";

import { useMemo } from "react";
import { useProfile } from "@/lib/data/profile";
import type { Workout, WorkoutSet } from "@/lib/data/types";
import { useRoutines, useWorkoutSets, useWorkouts } from "@/lib/data/workouts";
import { mondayOf } from "@/lib/domain/level-up";
import { toISODate } from "@/lib/domain/local-date";
import { DEFAULT_WEIGHT_UNIT, type WeightUnit } from "@/lib/domain/units";
import { recordBook, summarize, type WorkoutSummary } from "@/lib/domain/workouts";

// Everything the workout screens show, worked out from what is saved on the
// device: the workout going now, the history with each one's records, this
// week's totals, and each exercise's best.

export type WorkoutStats = { workout: Workout; sets: WorkoutSet[]; summary: WorkoutSummary; records: number };

const dayOf = (iso: string) => toISODate(new Date(iso));

export function useWorkoutData(now: Date | null) {
  const workouts = useWorkouts();
  const sets = useWorkoutSets();
  const routines = useRoutines();
  const profile = useProfile();

  const ready = Boolean(now) && !workouts.isPending && !sets.isPending && !routines.isPending && !profile.isPending;
  const unit: WeightUnit = profile.data?.weight_unit ?? DEFAULT_WEIGHT_UNIT;

  const derived = useMemo(() => {
    const list = workouts.data ?? [];
    const live = new Set(list.map((w) => w.id));
    const own = (sets.data ?? []).filter((s) => live.has(s.workout_id));
    const setsByWorkout = new Map<string, WorkoutSet[]>();
    for (const s of own) {
      const group = setsByWorkout.get(s.workout_id) ?? [];
      group.push(s);
      setsByWorkout.set(s.workout_id, group);
    }
    // Everything is on the device, so the records start from nothing.
    const book = recordBook([], list, own, dayOf);
    const newestFirst = [...list].sort((a, b) => b.started_at.localeCompare(a.started_at));
    const stats = (w: Workout): WorkoutStats => {
      const group = setsByWorkout.get(w.id) ?? [];
      return { workout: w, sets: group, summary: summarize(w, group), records: book.counts.get(w.id) ?? 0 };
    };
    const active = newestFirst.find((w) => !w.ended_at) ?? null;
    const history = newestFirst.filter((w) => w.ended_at).map(stats);
    // Names done before, the most recent first, for suggestions.
    const used: string[] = [];
    for (const w of newestFirst) for (const s of setsByWorkout.get(w.id) ?? []) if (!used.some((u) => u.toLowerCase() === s.exercise.trim().toLowerCase())) used.push(s.exercise.trim());
    return { setsByWorkout, book, newestFirst, active: active ? stats(active) : null, history, used };
  }, [workouts.data, sets.data]);

  const today = now ? toISODate(now) : "";
  const monday = now ? toISODate(mondayOf(now)) : "";
  const thisWeek = derived.history.filter((h) => dayOf(h.workout.started_at) >= monday);
  const week = {
    workouts: thisWeek.length,
    sets: thisWeek.reduce((n, h) => n + h.summary.sets, 0),
    volumeKg: thisWeek.reduce((n, h) => n + h.summary.volumeKg, 0),
    records: thisWeek.reduce((n, h) => n + h.records, 0),
  };
  const records = derived.history.reduce((n, h) => n + h.records, 0);

  return { ready, unit, routines: routines.data ?? [], week, records, today, ...derived };
}

export type WorkoutData = ReturnType<typeof useWorkoutData>;
