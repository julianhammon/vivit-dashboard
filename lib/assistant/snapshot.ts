"use client";

import type { SnapCard, Snapshot } from "@/lib/assistant/protocol";
import { db } from "@/lib/data/db";
import type { CardState } from "@/lib/data/types";
import { readXpInputs } from "@/lib/data/xp";
import { endsAt, focusedMinutes, isRunning } from "@/lib/domain/focus";
import { goalProgress, goalValue, pace } from "@/lib/domain/goals";
import { describeDays, isDue, streak, strength } from "@/lib/domain/habits";
import { toISODate } from "@/lib/domain/local-date";
import { isDue as isCardDue, mastery } from "@/lib/domain/srs";
import { DEFAULT_WEIGHT_UNIT, type WeightUnit } from "@/lib/domain/units";
import { bestFor, byStart, liftIn, recordBook, workoutName } from "@/lib/domain/workouts";
import { workOutXp, xpDetail, xpSummary } from "@/lib/domain/xp";
import { startOfDay } from "@/lib/dates";

// Everything on this device, read fresh for each question: the student's
// name, courses, every assignment, habits and the days each was done, goals
// with their steps and history, decks with every card, reviews, quiz scores,
// focus sessions, sleep, workouts, routines, bests and Campus XP. The
// assistant's tools look things up in it, and send the model only what it
// asks for, so a question about sleep shows it the nights, not the homework.

/** A year of habit days, so the history reaches as far back as the charts. */
const YEAR_DAYS = 366;
/** Comfortably under the 4.5 MB a request may carry. */
const BUDGET_BYTES = 3_000_000;
const STATE: Record<CardState, SnapCard["state"]> = { 0: "new", 1: "learning", 2: "review", 3: "relearning" };
const RATING = ["again", "hard", "good", "easy"] as const;

const clip = (text: string | null | undefined, max: number) => (text ? text.slice(0, max) : null);
const pad = (n: number) => String(n).padStart(2, "0");
const round2 = (n: number) => Math.round(n * 100) / 100;
/** A moment as the local date, "2026-11-19". */
const dayOf = (iso: string) => toISODate(new Date(iso));
/** A moment as the local time, "17:05". */
function clockOf(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** "7:05" or "07:05:00" as "07:05". */
function hhmm(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${pad(Number.isFinite(h) ? h : 0)}:${pad(Number.isFinite(m) ? m : 0)}`;
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = out.get(k);
    if (list) list.push(row);
    else out.set(k, [row]);
  }
  return out;
}

export async function buildSnapshot(now: Date): Promise<Snapshot> {
  const today = startOfDay(now);
  const todayKey = toISODate(today);
  const yearAgo = toISODate(new Date(today.getTime() - YEAR_DAYS * 86_400_000));

  const [profile, courses, assignments, habits, checks, goals, steps, entries, decks, cards, reviews, focus, quizzes, nights, workouts, sets, routines] = await Promise.all([
    db.profile.get("me"),
    db.courses.filter((c) => !c.deleted_at).toArray(),
    db.assignments.filter((a) => !a.deleted_at).toArray(),
    db.habits.filter((h) => !h.deleted_at).toArray(),
    db.habit_checks.filter((c) => !c.deleted_at).toArray(),
    db.goals.filter((g) => !g.deleted_at).toArray(),
    db.goal_steps.filter((s) => !s.deleted_at).toArray(),
    db.goal_entries.filter((e) => !e.deleted_at).toArray(),
    db.decks.filter((d) => !d.deleted_at).toArray(),
    db.cards.filter((c) => !c.deleted_at).toArray(),
    db.card_reviews.filter((r) => !r.deleted_at).toArray(),
    db.focus_sessions.filter((s) => !s.deleted_at).toArray(),
    db.quiz_attempts.filter((q) => !q.deleted_at).toArray(),
    db.sleep_logs.filter((l) => !l.deleted_at).toArray(),
    db.workouts.filter((w) => !w.deleted_at).toArray(),
    db.workout_sets.filter((s) => !s.deleted_at).toArray(),
    db.routines.filter((r) => !r.deleted_at).toArray(),
  ]);
  const unit: WeightUnit = profile?.weight_unit ?? DEFAULT_WEIGHT_UNIT;
  /** A weight in kilograms, as the student sees it. */
  const weight = (kg: number | null | undefined) => (kg === null || kg === undefined ? null : liftIn(Number(kg), unit));

  const courseName = new Map(courses.map((c) => [c.id, c.name]));
  const liveWorkouts = new Set(workouts.map((w) => w.id));
  const liveSets = sets.filter((s) => liveWorkouts.has(s.workout_id));
  const bests = recordBook([], workouts, liveSets, dayOf).bests;
  const liftKg = (exercise: string) => {
    const best = bestFor(bests, exercise)?.best_weight_kg;
    return best === null || best === undefined ? null : Number(best);
  };

  // ── Homework: open work first, soonest due first; then finished work, most recent first.
  const open = assignments
    .filter((a) => a.status !== "done")
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99"));
  const finished = assignments.filter((a) => a.status === "done").sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));

  // ── Habits, with every day each was done in the last year.
  const doneByHabit = new Map<string, Set<string>>();
  for (const c of checks) {
    if (!doneByHabit.has(c.habit_id)) doneByHabit.set(c.habit_id, new Set());
    doneByHabit.get(c.habit_id)!.add(c.checked_on);
  }

  // ── Goals going, then goals reached.
  const stepsByGoal = groupBy(
    [...steps].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
    (s) => s.goal_id,
  );
  const entriesByGoal = groupBy(
    [...entries].sort((a, b) => a.at.localeCompare(b.at)),
    (e) => e.goal_id,
  );
  const orderedGoals = [
    ...goals.filter((g) => !g.achieved_at).sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || a.created_at.localeCompare(b.created_at)),
    ...goals.filter((g) => g.achieved_at).sort((a, b) => (b.achieved_at ?? "").localeCompare(a.achieved_at ?? "")),
  ];

  // ── Study.
  const liveDecks = new Set(decks.map((d) => d.id));
  const cardsByDeck = groupBy(
    cards.filter((c) => liveDecks.has(c.deck_id)).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
    (c) => c.deck_id,
  );
  const quizzesByDeck = groupBy(
    [...quizzes].sort((a, b) => a.taken_at.localeCompare(b.taken_at)),
    (q) => q.deck_id,
  );
  const reviewDays = new Map<string, { on: string; deck_id: string; again: number; hard: number; good: number; easy: number }>();
  for (const r of reviews) {
    const rating = RATING[r.rating - 1];
    if (!rating) continue;
    const on = dayOf(r.reviewed_at);
    const key = `${on}|${r.deck_id}`;
    const row = reviewDays.get(key) ?? { on, deck_id: r.deck_id, again: 0, hard: 0, good: 0, easy: 0 };
    row[rating] += 1;
    reviewDays.set(key, row);
  }

  // ── Workouts.
  const routineName = new Map(routines.map((r) => [r.id, r.name]));
  const setsByWorkout = groupBy(
    [...liveSets].sort((a, b) => a.exercise_position - b.exercise_position || a.set_number - b.set_number),
    (s) => s.workout_id,
  );

  const report = workOutXp(await readXpInputs(), now, dayOf);
  const xp = xpSummary(report);

  const snapshot: Snapshot = {
    profile: {
      name: clip(profile?.display_name?.trim(), 80),
      school: clip(profile?.school?.trim(), 120),
      weight_unit: unit,
      set_up_on: profile?.onboarded_at ? dayOf(profile.onboarded_at) : null,
    },
    courses: courses
      .sort((a, b) => a.position - b.position)
      .slice(0, 60)
      .map((c) => ({ id: c.id, name: c.name.slice(0, 80), code: c.code.slice(0, 12) })),
    assignments: [...open, ...finished].slice(0, 1500).map((a) => ({
      id: a.id,
      title: a.title.slice(0, 200),
      course: a.course_id ? (courseName.get(a.course_id)?.slice(0, 80) ?? null) : null,
      kind: a.kind,
      due_date: a.due_date,
      due_time: a.due_time ? hhmm(a.due_time) : null,
      estimate_min: a.estimate_min,
      status: a.status,
      notes: clip(a.notes, 2000),
      completed_on: a.completed_at ? dayOf(a.completed_at) : null,
      added_on: dayOf(a.created_at),
    })),
    habits: habits
      .sort((a, b) => a.position - b.position)
      .slice(0, 60)
      .map((h) => {
        const done = doneByHabit.get(h.id) ?? new Set<string>();
        const since = dayOf(h.created_at);
        return {
          id: h.id,
          name: h.name.slice(0, 120),
          days: describeDays(h.days),
          mask: h.days,
          due_today: isDue(h.days, today),
          done_today: done.has(todayKey),
          streak: streak(h.days, done, today, since).count,
          strength: round2(strength(h.days, done, today, since)),
          started_on: since,
          done_on: [...done]
            .filter((d) => d >= yearAgo && d <= todayKey)
            .sort()
            .slice(-400),
        };
      }),
    goals: orderedGoals.slice(0, 100).map((g) => {
      const mine = stepsByGoal.get(g.id) ?? [];
      const progress = goalProgress(g, { weightKg: null, liftKg, steps: mine });
      const line =
        g.measure === "steps"
          ? `${mine.filter((s) => s.done_at).length} of ${mine.length} steps done`
          : `${goalValue(g, progress.current, unit)} of ${goalValue(g, g.target_value, unit)}${g.measure === "lift" && g.exercise ? `, ${g.exercise.slice(0, 40)}` : ""}`;
      // In the units the student sees: a lift in their weight unit, money in dollars, a count as it is.
      const shown = (v: number | null) => (v === null || v === undefined ? null : g.measure === "lift" ? liftIn(Number(v), unit) : round2(Number(v)));
      return {
        id: g.id,
        title: g.title.slice(0, 120),
        progress: line.slice(0, 80),
        deadline: g.deadline,
        pace: g.deadline && !g.achieved_at ? pace(g, progress.fraction, todayKey) : null,
        measure: g.measure,
        unit: clip(g.unit, 24),
        exercise: clip(g.exercise, 80),
        start: g.measure === "steps" ? 0 : shown(g.start_value),
        target: g.measure === "steps" ? mine.length : shown(g.target_value),
        current: g.measure === "steps" ? progress.current : shown(progress.current),
        note: clip(g.note, 500),
        set_on: dayOf(g.created_at),
        reached_on: g.achieved_at ? dayOf(g.achieved_at) : null,
        steps: mine.slice(0, 60).map((s) => ({ id: s.id, title: s.title.slice(0, 200), done_on: s.done_at ? dayOf(s.done_at) : null })),
        history: (entriesByGoal.get(g.id) ?? []).slice(-400).map((e) => ({ on: dayOf(e.at), value: shown(e.value) ?? 0 })),
      };
    }),
    decks: decks
      .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
      .slice(0, 200)
      .map((d) => {
        const own = cardsByDeck.get(d.id) ?? [];
        const known = mastery(own, now);
        return {
          id: d.id,
          title: d.title.slice(0, 80),
          cards: own.length,
          due: own.filter((c) => isCardDue(c, now)).length,
          known: known === null ? null : round2(known),
          assignment_id: d.assignment_id,
          course: d.course_id ? (courseName.get(d.course_id)?.slice(0, 80) ?? null) : null,
          made_on: dayOf(d.created_at),
          card_list: own.slice(0, 500).map((c) => ({
            id: c.id,
            front: c.front.slice(0, 500),
            back: c.back.slice(0, 1000),
            state: STATE[c.state] ?? "new",
            due_on: dayOf(c.due),
            reps: c.reps ?? 0,
            lapses: c.lapses ?? 0,
          })),
          quizzes: (quizzesByDeck.get(d.id) ?? []).slice(-200).map((q) => ({ on: dayOf(q.taken_at), correct: q.correct, total: q.total })),
        };
      }),
    reviews: [...reviewDays.values()].sort((a, b) => b.on.localeCompare(a.on)).slice(0, 3000),
    focus: [...focus]
      .sort((a, b) => b.started_at.localeCompare(a.started_at))
      .slice(0, 1500)
      .map((s) => ({
        id: s.id,
        kind: s.kind,
        on: dayOf(s.started_at),
        start: clockOf(s.started_at),
        minutes: Math.max(0, Math.round(s.minutes)),
        focused: focusedMinutes(s, now),
        running: isRunning(s, now),
        stopped_early: Boolean(s.stopped_at) && Date.parse(s.stopped_at as string) < endsAt(s).getTime(),
        label: clip(s.label, 80),
        assignment_id: s.assignment_id,
        deck_id: s.deck_id,
      })),
    sleep: [...nights]
      .sort((a, b) => b.night.localeCompare(a.night))
      .slice(0, 800)
      .map((n) => ({ night: n.night, bed_at: hhmm(n.bed_at), wake_at: hhmm(n.wake_at), minutes: Math.max(0, Math.round(n.minutes)), quality: n.quality ?? null })),
    workouts: [...workouts]
      .sort(byStart)
      .reverse()
      .slice(0, 500)
      .map((w) => ({
        id: w.id,
        name: workoutName(w).slice(0, 80),
        on: dayOf(w.started_at),
        start: clockOf(w.started_at),
        minutes: w.ended_at ? Math.max(0, Math.round((Date.parse(w.ended_at) - Date.parse(w.started_at)) / 60_000)) : null,
        going: !w.ended_at,
        notes: clip(w.notes, 500),
        routine: w.routine_id ? clip(routineName.get(w.routine_id), 80) : null,
        sets: (setsByWorkout.get(w.id) ?? []).slice(0, 80).map((s) => ({ exercise: s.exercise.slice(0, 80), set: s.set_number, reps: s.reps, weight: weight(s.weight_kg), done: s.done })),
      })),
    routines: [...routines]
      .sort((a, b) => a.position - b.position)
      .slice(0, 60)
      .map((r) => ({
        id: r.id,
        name: r.name.slice(0, 80),
        exercises: r.exercises.slice(0, 30).map((e) => ({ exercise: e.exercise.slice(0, 80), sets: e.sets, reps: e.reps, weight: weight(e.weight_kg) })),
      })),
    bests: bests.slice(0, 150).map((b) => ({
      exercise: b.exercise.slice(0, 80),
      best_weight: weight(b.best_weight_kg),
      best_reps: b.best_reps,
      estimated_max: weight(b.best_e1rm_kg),
      last_done_on: b.last_done,
    })),
    xp: {
      ...xp,
      challenges: xp.challenges.map((c) => ({ title: c.title.slice(0, 80), progress: c.progress.slice(0, 40), done: c.done })),
      badges_earned: xp.badges_earned.slice(0, 40).map((t) => t.slice(0, 40)),
      ...xpDetail(report),
    },
  };
  return fit(snapshot);
}

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

/**
 * Keeps a very full device's snapshot under the request limit, giving up the
 * oldest and least asked-about detail first. Most devices never get near it.
 */
export function fit(snapshot: Snapshot): Snapshot {
  if (bytes(snapshot) <= BUDGET_BYTES) return snapshot;
  const cuts: ((s: Snapshot) => Snapshot)[] = [
    (s) => ({ ...s, reviews: s.reviews?.slice(0, 365), focus: s.focus?.slice(0, 300) }),
    (s) => ({ ...s, workouts: s.workouts?.slice(0, 120), sleep: s.sleep?.slice(0, 200) }),
    (s) => ({ ...s, decks: s.decks.map((d) => ({ ...d, card_list: d.card_list?.slice(0, 150) })) }),
    (s) => ({ ...s, assignments: s.assignments.slice(0, 500).map((a) => (a.status === "done" ? { ...a, notes: clip(a.notes, 200) } : a)) }),
    (s) => ({ ...s, decks: s.decks.map((d) => ({ ...d, card_list: d.card_list?.slice(0, 40) })), goals: s.goals.map((g) => ({ ...g, history: g.history?.slice(-60) })) }),
  ];
  let out = snapshot;
  for (const cut of cuts) {
    out = cut(out);
    if (bytes(out) <= BUDGET_BYTES) return out;
  }
  return out;
}
