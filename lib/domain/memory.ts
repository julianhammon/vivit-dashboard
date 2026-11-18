import type { MemoryState } from "@/lib/data/types";

// What a flashcard's spaced-repetition memory starts as. Kept apart from
// srs.ts so the database code, loaded on every page, does not pull in the
// scheduler.

/** A new card: never reviewed, due straight away. */
export function newMemory(at: string): MemoryState {
  return { due: at, stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0, last_review: null };
}
