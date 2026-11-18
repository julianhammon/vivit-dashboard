// Record shapes. They live in the browser's own database (see db.ts) until
// the school approves accounts, and are shaped so a server database can take
// them over then: every record says where it came from (source, external_id,
// read_only, for the school's own system later) and when it changed
// (created_at, updated_at, and deleted_at, so a sync can tell "deleted" from
// "never existed"). Dates are local calendar dates, "2026-11-13"; times are
// "17:00:00"; moments are ISO 8601.

export const KINDS = ["homework", "test", "quiz", "project", "reading", "other"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  homework: "Homework",
  test: "Test",
  quiz: "Quiz",
  project: "Project",
  reading: "Reading",
  other: "Other",
};

export type Status = "todo" | "doing" | "done";

/** Where a record came from. Only "local" exists until the school's system is connected. */
export type Sourced = { source: string; external_id: string | null; read_only: boolean };
export type Stamped = { created_at: string; updated_at: string; deleted_at: string | null };

/** The one student on this device. */
export type Profile = {
  id: "me";
  display_name: string | null;
  school: string | null;
  timezone: string | null;
  onboarded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Course = {
  id: string;
  name: string;
  code: string;
  position: number;
} & Sourced &
  Stamped;

export type Assignment = {
  id: string;
  course_id: string | null;
  title: string;
  notes: string | null;
  kind: Kind;
  due_date: string | null;
  due_time: string | null;
  estimate_min: number | null;
  status: Status;
  completed_at: string | null;
  url: string | null;
} & Sourced &
  Stamped;

/** What the editor produces. Saving fills in the rest. */
export type AssignmentDraft = {
  title: string;
  course_id: string | null;
  kind: Kind;
  due_date: string | null;
  due_time: string | null;
  estimate_min: number | null;
  notes: string | null;
};

/** A habit: something done on chosen weekdays, ticked off day by day. */
export type Habit = {
  id: string;
  name: string;
  /** Weekdays it is due, as bits: Sunday 1, Monday 2 ... Saturday 64. */
  days: number;
  position: number;
} & Sourced &
  Stamped;

/** A habit done on a day. Taking the tick back marks it deleted, like any other record. */
export type HabitCheck = {
  habit_id: string;
  checked_on: string;
} & Sourced &
  Stamped;

/**
 * What a goal is measured by. Body weight and a lift follow the weigh-ins and
 * workouts that arrive with Level Up (Milestone 7); until then a goal is a
 * number kept by hand or a list of steps.
 */
export type GoalMeasure = "weight" | "lift" | "number" | "steps";

export type Goal = {
  id: string;
  title: string;
  measure: GoalMeasure;
  exercise: string | null;
  /** For a number goal: what it is counted in, like "books". */
  unit: string | null;
  start_value: number | null;
  target_value: number | null;
  current_value: number | null;
  deadline: string | null;
  note: string | null;
  achieved_at: string | null;
} & Sourced &
  Stamped;

export type GoalStep = {
  id: string;
  goal_id: string;
  title: string;
  position: number;
  done_at: string | null;
} & Sourced &
  Stamped;

/** A set of flashcards, often for one test. */
export type Deck = {
  id: string;
  title: string;
  course_id: string | null;
  /** The test or quiz it is for, when there is one. */
  assignment_id: string | null;
  position: number;
} & Sourced &
  Stamped;

/** Where a card is in spaced repetition (FSRS): 0 new, 1 learning, 2 review, 3 relearning. */
export type CardState = 0 | 1 | 2 | 3;

/** How well a card was known: 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type Grade = 1 | 2 | 3 | 4;

/** A card's memory, as FSRS keeps it (ts-fsrs field names): when it is due next and how well it is held. */
export type MemoryState = {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: CardState;
  last_review: string | null;
};

/**
 * A flashcard: a question on the front, the answer on the back, three wrong
 * answers for multiple-choice quizzes, and its spaced-repetition memory.
 */
export type StudyCard = {
  id: string;
  deck_id: string;
  front: string;
  back: string;
  distractors: string[];
  position: number;
} & MemoryState &
  Sourced &
  Stamped;

/** One answer in a review, with the card's memory before it, so the answer can be taken back. */
export type CardReview = {
  id: string;
  card_id: string;
  deck_id: string;
  rating: Grade;
  reviewed_at: string;
  before: MemoryState;
} & Sourced &
  Stamped;

/** A timed stretch of focus, or the break after one. Time is worked out from when it started, never counted on the device. */
export type FocusSession = {
  id: string;
  kind: "focus" | "break";
  started_at: string;
  minutes: number;
  stopped_at: string | null;
  label: string | null;
  assignment_id: string | null;
  deck_id: string | null;
} & Sourced &
  Stamped;

/** A finished quiz on a deck. */
export type QuizAttempt = {
  id: string;
  deck_id: string;
  correct: number;
  total: number;
  taken_at: string;
} & Sourced &
  Stamped;
