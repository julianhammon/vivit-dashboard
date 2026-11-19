"use client";

import type { Snapshot } from "@/lib/assistant/protocol";
import { db } from "@/lib/data/db";
import { readXpInputs } from "@/lib/data/xp";
import { describeDays, isDue, streak } from "@/lib/domain/habits";
import { goalProgress, goalValue, pace } from "@/lib/domain/goals";
import { isDue as isCardDue, mastery } from "@/lib/domain/srs";
import { toISODate } from "@/lib/domain/local-date";
import { DEFAULT_WEIGHT_UNIT } from "@/lib/domain/units";
import { bestFor, recordBook } from "@/lib/domain/workouts";
import { workOutXp, xpSummary } from "@/lib/domain/xp";
import { startOfDay } from "@/lib/dates";

// The snapshot of the student's work that goes with each question, read fresh
// from this device's database. It holds only what the assistant's tools can
// look up: open homework and the last two weeks' finished work, course names,
// habits, goals and decks, and their Campus XP in a few numbers. Not their
// name, their school, or anything older. Workouts are read only to say how far
// a lift goal has got.

const RECENT_DAYS = 14;
const clip = (text: string | null, max: number) => (text ? text.slice(0, max) : null);

export async function buildSnapshot(now: Date): Promise<Snapshot> {
  const today = startOfDay(now);
  const todayKey = toISODate(today);
  const since = new Date(now.getTime() - RECENT_DAYS * 86_400_000).toISOString();

  const [courses, assignments, habits, checks, goals, steps, decks, cards, workouts, workoutSets, profile] = await Promise.all([
    db.courses.filter((c) => !c.deleted_at).toArray(),
    db.assignments.filter((a) => !a.deleted_at && (a.status !== "done" || (a.completed_at ?? "") >= since)).toArray(),
    db.habits.filter((h) => !h.deleted_at).toArray(),
    db.habit_checks.filter((c) => !c.deleted_at).toArray(),
    db.goals.filter((g) => !g.deleted_at && !g.achieved_at).toArray(),
    db.goal_steps.filter((s) => !s.deleted_at).toArray(),
    db.decks.filter((d) => !d.deleted_at).toArray(),
    db.cards.filter((c) => !c.deleted_at).toArray(),
    db.workouts.filter((w) => !w.deleted_at).toArray(),
    db.workout_sets.filter((s) => !s.deleted_at).toArray(),
    db.profile.get("me"),
  ]);
  const xp = xpSummary(workOutXp(await readXpInputs(), now, (iso) => toISODate(new Date(iso))));

  const liveWorkouts = new Set(workouts.map((w) => w.id));
  const bests = recordBook([], workouts, workoutSets.filter((s) => liveWorkouts.has(s.workout_id)), (iso) => toISODate(new Date(iso))).bests;
  const unit = profile?.weight_unit ?? DEFAULT_WEIGHT_UNIT;
  const liftKg = (exercise: string) => {
    const best = bestFor(bests, exercise)?.best_weight_kg;
    return best === null || best === undefined ? null : Number(best);
  };

  const courseName = new Map(courses.map((c) => [c.id, c.name]));
  // Open work first, soonest due first; finished work after.
  const ordered = [...assignments].sort(
    (a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
  );

  const doneByHabit = new Map<string, Set<string>>();
  for (const c of checks) {
    if (!doneByHabit.has(c.habit_id)) doneByHabit.set(c.habit_id, new Set());
    doneByHabit.get(c.habit_id)!.add(c.checked_on);
  }

  const cardsByDeck = new Map<string, typeof cards>();
  for (const c of cards) {
    if (!cardsByDeck.has(c.deck_id)) cardsByDeck.set(c.deck_id, []);
    cardsByDeck.get(c.deck_id)!.push(c);
  }

  return {
    courses: courses.sort((a, b) => a.position - b.position).slice(0, 30).map((c) => ({ name: c.name.slice(0, 80), code: c.code.slice(0, 12) })),
    assignments: ordered.slice(0, 200).map((a) => ({
      id: a.id,
      title: a.title.slice(0, 200),
      course: a.course_id ? (courseName.get(a.course_id)?.slice(0, 80) ?? null) : null,
      kind: a.kind,
      due_date: a.due_date,
      due_time: a.due_time ? a.due_time.slice(0, 5) : null,
      estimate_min: a.estimate_min,
      status: a.status,
      notes: clip(a.notes, 600),
    })),
    habits: habits
      .sort((a, b) => a.position - b.position)
      .slice(0, 30)
      .map((h) => {
        const done = doneByHabit.get(h.id) ?? new Set<string>();
        const s = streak(h.days, done, today, toISODate(new Date(h.created_at)));
        return { name: h.name.slice(0, 120), days: describeDays(h.days), due_today: isDue(h.days, today), done_today: done.has(todayKey), streak: s.count };
      }),
    goals: goals.slice(0, 30).map((g) => {
      const mine = steps.filter((s) => s.goal_id === g.id);
      const progress = goalProgress(g, { weightKg: null, liftKg, steps: mine });
      const line =
        g.measure === "steps"
          ? `${mine.filter((s) => s.done_at).length} of ${mine.length} steps done`
          : `${goalValue(g, progress.current, unit)} of ${goalValue(g, g.target_value, unit)}${g.measure === "lift" && g.exercise ? `, ${g.exercise.slice(0, 40)}` : ""}`;
      return { title: g.title.slice(0, 120), progress: line.slice(0, 80), deadline: g.deadline, pace: g.deadline ? pace(g, progress.fraction, todayKey) : null };
    }),
    decks: decks.slice(0, 60).map((d) => {
      const own = cardsByDeck.get(d.id) ?? [];
      const known = mastery(own, now);
      return {
        id: d.id,
        title: d.title.slice(0, 80),
        cards: own.length,
        due: own.filter((c) => isCardDue(c, now)).length,
        known: known === null ? null : Math.round(known * 100) / 100,
        assignment_id: d.assignment_id,
      };
    }),
    xp: {
      ...xp,
      challenges: xp.challenges.map((c) => ({ title: c.title.slice(0, 80), progress: c.progress.slice(0, 40), done: c.done })),
      badges_earned: xp.badges_earned.slice(0, 40).map((t) => t.slice(0, 40)),
    },
  };
}
