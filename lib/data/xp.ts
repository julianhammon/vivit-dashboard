"use client";

import { useMemo, useSyncExternalStore } from "react";
import { liveQuery } from "dexie";
import { db } from "@/lib/data/db";
import { toISODate } from "@/lib/domain/local-date";
import { recordBook } from "@/lib/domain/workouts";
import type { XpInputs } from "@/lib/domain/xp";

// Campus XP reads a little from almost every table, and several parts of the
// app show it at once: the status bar, Today, the XP page and the badge news.
// So each read is shared: one live query per table however many are
// watching, each re-run only when its own table changes, and cut down to the
// few fields XP needs. Nothing about XP is written: it is all worked out.

const noSubscribe = () => () => {};
const dayOf = (iso: string) => toISODate(new Date(iso));

// ── What XP is worked out from, one table (or two) at a time ──────────────

async function readHomework() {
  const done = await db.assignments.where("status").equals("done").filter((a) => !a.deleted_at && Boolean(a.completed_at)).toArray();
  return done.map((a) => ({ completed_at: a.completed_at as string, due_date: a.due_date }));
}

async function readReviews() {
  return (await db.card_reviews.filter((r) => !r.deleted_at).toArray()).map((r) => r.reviewed_at);
}

async function readQuizzes() {
  return (await db.quiz_attempts.filter((q) => !q.deleted_at).toArray()).map((q) => ({ taken_at: q.taken_at, total: q.total }));
}

async function readFocus() {
  const sessions = await db.focus_sessions.filter((s) => !s.deleted_at && s.kind === "focus").toArray();
  return sessions.map((s) => ({ started_at: s.started_at, minutes: s.minutes, stopped_at: s.stopped_at }));
}

/** Ticks of a habit no longer tracked still count: the work was done. */
async function readHabitTicks() {
  return (await db.habit_checks.filter((c) => !c.deleted_at).toArray()).map((c) => c.checked_on);
}

/** Finished workouts and the personal records each set, counted the same way as on Workouts. */
async function readWorkouts() {
  const [workouts, sets] = await Promise.all([db.workouts.filter((w) => !w.deleted_at).toArray(), db.workout_sets.filter((s) => !s.deleted_at).toArray()]);
  const live = new Set(workouts.map((w) => w.id));
  const book = recordBook(
    [],
    workouts,
    sets.filter((s) => live.has(s.workout_id)),
    dayOf,
  );
  return workouts.filter((w) => w.ended_at).map((w) => ({ started_at: w.started_at, records: book.counts.get(w.id) ?? 0 }));
}

async function readSleep() {
  return (await db.sleep_logs.filter((s) => !s.deleted_at).toArray()).map((s) => s.night);
}

async function readGoals() {
  const [goals, steps] = await Promise.all([db.goals.filter((g) => !g.deleted_at).toArray(), db.goal_steps.filter((s) => !s.deleted_at && Boolean(s.done_at)).toArray()]);
  const live = new Set(goals.map((g) => g.id));
  return {
    reached: goals.filter((g) => g.achieved_at).map((g) => g.achieved_at as string),
    steps: steps.filter((s) => live.has(s.goal_id)).map((s) => s.done_at as string),
  };
}

async function readDecks() {
  return (await db.decks.filter((d) => !d.deleted_at).toArray()).map((d) => d.created_at);
}

/** Everything XP is worked out from, read once: for the assistant's snapshot. */
export async function readXpInputs(): Promise<XpInputs> {
  const [homework, reviews, quizzes, focus, habitTicks, workouts, sleep, goals, decks] = await Promise.all([
    readHomework(),
    readReviews(),
    readQuizzes(),
    readFocus(),
    readHabitTicks(),
    readWorkouts(),
    readSleep(),
    readGoals(),
    readDecks(),
  ]);
  return { homework, reviews, quizzes, focus, habitTicks, workouts, sleep, goalSteps: goals.steps, goalsReached: goals.reached, decks };
}

// ── The same, live and shared ─────────────────────────────────────────────

/** A live read shared by everything that shows it; started by the first to watch, stopped when the last one goes. */
function shared<T>(query: () => Promise<T>): () => T | undefined {
  let value: T | undefined;
  let running: { unsubscribe(): void } | null = null;
  const listeners = new Set<() => void>();
  const subscribe = (notify: () => void) => {
    listeners.add(notify);
    running ??= liveQuery(query).subscribe({
      next: (next) => {
        value = next;
        for (const listener of listeners) listener();
      },
      error: (error) => console.error("Campus XP could not read this device's data", error),
    });
    return () => {
      listeners.delete(notify);
      if (listeners.size === 0) {
        running?.unsubscribe();
        running = null;
        value = undefined;
      }
    };
  };
  const read = () => value;
  const readOnServer = () => undefined;
  return function useShared() {
    // Like useLive: nothing on the server's pass, so the first draw in the browser matches it.
    const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
    const data = useSyncExternalStore(subscribe, read, readOnServer);
    return hydrated ? data : undefined;
  };
}

const useHomework = shared(readHomework);
const useReviews = shared(readReviews);
const useQuizzes = shared(readQuizzes);
const useFocus = shared(readFocus);
const useHabitTicks = shared(readHabitTicks);
const useWorkouts = shared(readWorkouts);
const useSleep = shared(readSleep);
const useGoals = shared(readGoals);
const useDecks = shared(readDecks);

/** Everything XP is worked out from, kept current, or undefined until all of it has been read. */
export function useXpInputs(): XpInputs | undefined {
  const homework = useHomework();
  const reviews = useReviews();
  const quizzes = useQuizzes();
  const focus = useFocus();
  const habitTicks = useHabitTicks();
  const workouts = useWorkouts();
  const sleep = useSleep();
  const goals = useGoals();
  const decks = useDecks();
  return useMemo(() => {
    if (!homework || !reviews || !quizzes || !focus || !habitTicks || !workouts || !sleep || !goals || !decks) return undefined;
    return { homework, reviews, quizzes, focus, habitTicks, workouts, sleep, goalSteps: goals.steps, goalsReached: goals.reached, decks };
  }, [homework, reviews, quizzes, focus, habitTicks, workouts, sleep, goals, decks]);
}
