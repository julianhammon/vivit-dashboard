"use client";

import { useSyncExternalStore } from "react";
import Dexie, { type EntityTable, type Table } from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import type {
  Assignment,
  CardReview,
  Course,
  Deck,
  FocusSession,
  Goal,
  GoalEntry,
  GoalStep,
  Habit,
  HabitCheck,
  Profile,
  QuizAttempt,
  Routine,
  SleepLog,
  Sourced,
  Stamped,
  StudyCard,
  Workout,
  WorkoutSet,
} from "@/lib/data/types";
import { newMemory } from "@/lib/domain/memory";

// The browser's own database (IndexedDB, through Dexie). Everything a student
// adds is kept here, on this device, and nowhere else: no account, no server.
// Screens read through live queries, so a change anywhere shows everywhere at
// once, in every open tab.

export const db = new Dexie("vivit") as Dexie & {
  profile: EntityTable<Profile, "id">;
  courses: EntityTable<Course, "id">;
  assignments: EntityTable<Assignment, "id">;
  habits: EntityTable<Habit, "id">;
  habit_checks: Table<HabitCheck, [string, string]>;
  goals: EntityTable<Goal, "id">;
  goal_steps: EntityTable<GoalStep, "id">;
  decks: EntityTable<Deck, "id">;
  cards: EntityTable<StudyCard, "id">;
  card_reviews: EntityTable<CardReview, "id">;
  focus_sessions: EntityTable<FocusSession, "id">;
  quiz_attempts: EntityTable<QuizAttempt, "id">;
  routines: EntityTable<Routine, "id">;
  workouts: EntityTable<Workout, "id">;
  workout_sets: EntityTable<WorkoutSet, "id">;
  sleep_logs: EntityTable<SleepLog, "id">;
  goal_entries: EntityTable<GoalEntry, "id">;
};

// Indexes only; every field is stored. Records are few, so filtering happens in memory.
db.version(1).stores({
  profile: "id",
  courses: "id, position",
  assignments: "id, course_id, due_date, status",
});

// Milestone 4: habits and goals. A habit is ticked at most once a day, so its
// checks are keyed by habit and day together.
db.version(2).stores({
  habits: "id, position",
  habit_checks: "[habit_id+checked_on], habit_id, checked_on",
  goals: "id",
  goal_steps: "id, goal_id, position",
});

// Milestone 5: flashcard decks and their cards.
db.version(3).stores({
  decks: "id, position",
  cards: "id, deck_id, position",
});

// Milestone 6: spaced repetition, focus sessions and quiz scores. Cards made
// before it start as new, due straight away.
db.version(4)
  .stores({
    card_reviews: "id, card_id, reviewed_at",
    focus_sessions: "id, started_at",
    quiz_attempts: "id, deck_id",
  })
  .upgrade((tx) =>
    tx
      .table("cards")
      .toCollection()
      .modify((card: StudyCard) => {
        if (card.state === undefined) Object.assign(card, newMemory(card.created_at));
      }),
  );

// Milestone 7: workouts and their routines and sets, sleep (one log a night),
// and each update to a goal's value, for its chart.
db.version(5).stores({
  routines: "id, position",
  workouts: "id, started_at",
  workout_sets: "id, workout_id",
  sleep_logs: "id, &night",
  goal_entries: "id, goal_id, at",
});

export type Result<T> = { data: T | undefined; isPending: boolean; isError: boolean };

const noSubscribe = () => () => {};

/**
 * A live read: undefined while it loads, then kept current as the data
 * changes. The server has no browser database, so the page is first drawn
 * without the data; it only shows once React has taken over the page, so
 * the first draw in the browser matches the server's.
 */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []): Result<T> {
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  const live = useLiveQuery(query, deps);
  const data = hydrated ? live : undefined;
  return { data, isPending: data === undefined, isError: false };
}

export type SaveOptions<TOut> = { onSuccess?: (out: TOut) => void; onError?: (error: unknown) => void };

/**
 * A save, shaped like the rest of the app expects: mutate() to fire and
 * forget, with optional onSuccess and onError, or mutateAsync() to wait and
 * handle a failure yourself. A write to the device can fail (storage full, a
 * private window that allows none); unless the caller handles it, it says so.
 */
export function saver<TVars, TOut = void>(write: (vars: TVars) => Promise<TOut>, failure: string) {
  return {
    mutateAsync: write,
    mutate: (vars: TVars, options?: SaveOptions<TOut>) => {
      write(vars).then(
        (out) => options?.onSuccess?.(out),
        (error: unknown) => {
          if (options?.onError) options.onError(error);
          else toast.error(failure, { description: error instanceof Error ? error.message : undefined });
        },
      );
    },
    isPending: false,
  };
}

export const now = () => new Date().toISOString();

/** The fields every record made on this device starts with: made here, by the student, not deleted. */
export function newRecord(stamp = now()): Sourced & Stamped {
  return { source: "local", external_id: null, read_only: false, created_at: stamp, updated_at: stamp, deleted_at: null };
}
