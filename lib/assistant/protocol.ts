// What passes between the assistant panel and its server route. Free of
// server-only and browser-only imports, so both sides share it.
//
// The student's data lives in their browser, so each question carries a
// snapshot of all of it: homework, courses, habits and every day they were
// done, goals with their steps and history, decks with every card, reviews,
// quiz scores, focus sessions, sleep, workouts, routines, Campus XP and the
// name they gave. The server's tools read from that snapshot, and only what a
// tool returns reaches the model. The assistant cannot change anything
// itself: it proposes, the panel shows each proposal with Confirm, and only
// the student's press changes their data.

import { z } from "zod";
import { KINDS } from "@/lib/data/types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM = /^\d{2}:\d{2}$/;
export const DATE = z.string().regex(ISO_DATE).describe("A date, YYYY-MM-DD, in the student's time zone");
export const TIME = z.string().regex(HH_MM).describe("A time, HH:MM, 24-hour");
const ID = z.string().max(64);
const DAY = z.string().regex(ISO_DATE);
const CLOCK = z.string().regex(HH_MM);
const count = () => z.number().int().min(0);

export const ChatTurn = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(8000),
});
export type ChatTurn = z.infer<typeof ChatTurn>;

/** Where the student is and what time it is for them, sent with every question. */
export const AssistantContext = z.object({
  /** Local date, "2026-11-17". */
  today: z.string().regex(ISO_DATE),
  /** Local time, "17:05". */
  time: z.string().regex(HH_MM),
  timezone: z.string().max(64),
  /** The view on screen, like "Homework". */
  view: z.string().max(60).nullable(),
  /** The assignment the question is about, when it was asked from one. */
  focus: z.string().max(64).nullable(),
});
export type AssistantContext = z.infer<typeof AssistantContext>;

// ── The snapshot ───────────────────────────────────────────────────────────
//
// Fields added after Milestone 8 are optional, so an app still open from
// before keeps getting answers until it reloads.

export const SnapAssignment = z.object({
  id: ID,
  title: z.string().max(200),
  /** The course's name, when it has one. */
  course: z.string().max(80).nullable(),
  kind: z.enum(KINDS),
  due_date: DAY.nullable(),
  /** "17:00", or null for "by the end of the day". */
  due_time: CLOCK.nullable(),
  estimate_min: z.number().int().nullable(),
  status: z.enum(["todo", "doing", "done"]),
  notes: z.string().max(2000).nullable(),
  /** The day it was finished, for finished work. */
  completed_on: DAY.nullable().optional(),
  /** The day it was added. */
  added_on: DAY.optional(),
});
export type SnapAssignment = z.infer<typeof SnapAssignment>;

export const SnapCourse = z.object({ id: ID.optional(), name: z.string().max(80), code: z.string().max(12) });

export const SnapHabit = z.object({
  id: ID.optional(),
  name: z.string().max(120),
  /** "Every day", "Mon, Wed, Fri". */
  days: z.string().max(60),
  /** The same days as bits: Sunday 1, Monday 2 ... Saturday 64. */
  mask: z.number().int().min(0).max(127).optional(),
  due_today: z.boolean(),
  done_today: z.boolean(),
  streak: z.number().int(),
  /** 0 to 1: how firmly it is held, built up over every due day. */
  strength: z.number().min(0).max(1).optional(),
  started_on: DAY.optional(),
  /** Every day it was done in the last year, oldest first. */
  done_on: z.array(DAY).max(400).optional(),
});
export type SnapHabit = z.infer<typeof SnapHabit>;

export const SnapGoal = z.object({
  id: ID.optional(),
  title: z.string().max(120),
  /** "7 of 12 books", "1 of 4 steps done". */
  progress: z.string().max(80),
  deadline: DAY.nullable(),
  /** "ahead", "on track" or "behind", when it has a deadline. */
  pace: z.string().max(20).nullable(),
  measure: z.enum(["weight", "lift", "number", "steps", "money"]).optional(),
  /** What a number goal counts, like "books". */
  unit: z.string().max(24).nullable().optional(),
  /** The lift, for a lift goal. */
  exercise: z.string().max(80).nullable().optional(),
  /** In the units the student sees: dollars, their weight unit, or the goal's own count; steps done for a steps goal. */
  start: z.number().nullable().optional(),
  target: z.number().nullable().optional(),
  current: z.number().nullable().optional(),
  note: z.string().max(500).nullable().optional(),
  set_on: DAY.optional(),
  reached_on: DAY.nullable().optional(),
  steps: z.array(z.object({ id: ID, title: z.string().max(200), done_on: DAY.nullable() })).max(60).optional(),
  /** Each update to its value, oldest first, in the units the student sees. */
  history: z.array(z.object({ on: DAY, value: z.number() })).max(400).optional(),
});
export type SnapGoal = z.infer<typeof SnapGoal>;

export const SnapCard = z.object({
  id: ID,
  front: z.string().max(500),
  back: z.string().max(1000),
  state: z.enum(["new", "learning", "review", "relearning"]),
  /** When it comes back for review. */
  due_on: DAY,
  reps: count(),
  lapses: count(),
});
export type SnapCard = z.infer<typeof SnapCard>;

export const SnapDeck = z.object({
  id: ID,
  title: z.string().max(80),
  cards: z.number().int(),
  /** Cards due for review now. */
  due: count(),
  /** Average chance of recall across its cards, 0 to 1; null with no cards. */
  known: z.number().min(0).max(1).nullable(),
  /** The test it is for. */
  assignment_id: ID.nullable(),
  course: z.string().max(80).nullable().optional(),
  made_on: DAY.optional(),
  /** Every card, in the deck's order. */
  card_list: z.array(SnapCard).max(500).optional(),
  /** Each quiz taken on it, oldest first. */
  quizzes: z.array(z.object({ on: DAY, correct: count(), total: count() })).max(200).optional(),
});
export type SnapDeck = z.infer<typeof SnapDeck>;

/** Answers given in reviews, one row per deck per day. */
export const SnapReviewDay = z.object({ on: DAY, deck_id: ID, again: count(), hard: count(), good: count(), easy: count() });

export const SnapFocus = z.object({
  id: ID,
  kind: z.enum(["focus", "break"]),
  on: DAY,
  start: CLOCK,
  minutes: count(),
  /** Minutes actually focused, up to now for one still running. */
  focused: count(),
  running: z.boolean(),
  stopped_early: z.boolean(),
  label: z.string().max(80).nullable(),
  assignment_id: ID.nullable(),
  deck_id: ID.nullable(),
});
export type SnapFocus = z.infer<typeof SnapFocus>;

export const SnapNight = z.object({
  /** The date the night began. */
  night: DAY,
  bed_at: CLOCK,
  wake_at: CLOCK,
  minutes: count(),
  /** 1 (poor) to 5 (great). */
  quality: z.number().int().min(1).max(5).nullable(),
});
export type SnapNight = z.infer<typeof SnapNight>;

const weight = () => z.number().min(0).nullable().describe("In the student's weight unit");

export const SnapWorkout = z.object({
  id: ID,
  name: z.string().max(80),
  on: DAY,
  start: CLOCK,
  /** How long it lasted; null while it is still going. */
  minutes: z.number().int().nullable(),
  going: z.boolean(),
  notes: z.string().max(500).nullable(),
  routine: z.string().max(80).nullable(),
  sets: z.array(z.object({ exercise: z.string().max(80), set: z.number().int(), reps: z.number().int().nullable(), weight: weight(), done: z.boolean() })).max(80),
});
export type SnapWorkout = z.infer<typeof SnapWorkout>;

export const SnapRoutine = z.object({
  id: ID,
  name: z.string().max(80),
  exercises: z.array(z.object({ exercise: z.string().max(80), sets: z.number().int(), reps: z.number().int().nullable(), weight: weight() })).max(30),
});
export type SnapRoutine = z.infer<typeof SnapRoutine>;

export const SnapBest = z.object({
  exercise: z.string().max(80),
  best_weight: weight(),
  best_reps: z.number().int().nullable(),
  estimated_max: weight(),
  last_done_on: DAY.nullable(),
});
export type SnapBest = z.infer<typeof SnapBest>;

export const SnapProfile = z.object({
  /** What the app calls them, as they typed it at setup. */
  name: z.string().max(80).nullable(),
  school: z.string().max(120).nullable().optional(),
  weight_unit: z.enum(["lb", "kg"]),
  set_up_on: DAY.nullable(),
});
export type SnapProfile = z.infer<typeof SnapProfile>;

export const Snapshot = z.object({
  profile: SnapProfile.optional(),
  courses: z.array(SnapCourse).max(60),
  /** Every assignment: open work first, then finished work, newest first. */
  assignments: z.array(SnapAssignment).max(1500),
  habits: z.array(SnapHabit).max(60),
  /** Goals going and goals reached. */
  goals: z.array(SnapGoal).max(100),
  decks: z.array(SnapDeck).max(200),
  reviews: z.array(SnapReviewDay).max(3000).optional(),
  /** Focus sessions and breaks, newest first. */
  focus: z.array(SnapFocus).max(1500).optional(),
  /** Nights logged, newest first. */
  sleep: z.array(SnapNight).max(800).optional(),
  /** Workouts, newest first. */
  workouts: z.array(SnapWorkout).max(500).optional(),
  routines: z.array(SnapRoutine).max(60).optional(),
  /** Each exercise's best, the most recently done first. */
  bests: z.array(SnapBest).max(150).optional(),
  /** Campus XP, worked out on the device: points for effort, never grades. */
  xp: z
    .object({
      level: z.number().int().min(1),
      total_xp: count(),
      xp_to_next_level: count(),
      this_week_xp: count(),
      streak_days: count(),
      /** This week's three challenges: "Answer 100 flashcards", "45 / 100". */
      challenges: z.array(z.object({ title: z.string().max(80), progress: z.string().max(40), done: z.boolean() })).max(3),
      badges_earned: z.array(z.string().max(40)).max(40),
      /** The badges closest to being earned. */
      next_badges: z.array(z.object({ title: z.string().max(40), how: z.string().max(80), progress: z.string().max(40) })).max(3),
      today_xp: count().optional(),
      best_streak: count().optional(),
      /** This week's XP by where it came from. */
      week_sources: z.array(z.object({ source: z.string().max(40), points: count() })).max(10).optional(),
      /** XP each of the last eight weeks, this week last. */
      weeks: z.array(z.object({ monday: DAY, points: count(), challenges: count() })).max(12).optional(),
      /** Every badge: how it is earned, how far along, and the day it was earned. */
      badges: z.array(z.object({ title: z.string().max(40), how: z.string().max(80), progress: z.string().max(40), earned_on: DAY.nullable() })).max(40).optional(),
      /** Every badge earned and challenge finished, newest first. */
      earned: z.array(z.object({ title: z.string().max(80), kind: z.enum(["badge", "challenge"]), on: DAY })).max(300).optional(),
    })
    .optional(),
});
export type Snapshot = z.infer<typeof Snapshot>;

export const AssistantRequest = z.object({
  messages: z.array(ChatTurn).min(1).max(30),
  context: AssistantContext,
  snapshot: Snapshot,
});
export type AssistantRequest = z.infer<typeof AssistantRequest>;

// ── Proposals ──────────────────────────────────────────────────────────────

export const NewAssignment = z.object({
  title: z.string().min(1).max(200),
  course: z.string().max(80).nullable().describe("One of their course names or codes, or null"),
  kind: z.enum(KINDS),
  due_date: DATE.nullable(),
  due_time: TIME.nullable(),
  estimate_min: z.number().int().min(1).max(1440).nullable().describe("How long it will take, in minutes"),
  notes: z.string().max(2000).nullable(),
});
export type NewAssignment = z.infer<typeof NewAssignment>;

export const AssignmentChanges = z.object({
  title: z.string().min(1).max(200).optional(),
  course: z.string().max(80).nullable().optional(),
  kind: z.enum(KINDS).optional(),
  due_date: DATE.nullable().optional().describe("Null removes the due date"),
  due_time: TIME.nullable().optional().describe("Null removes the time"),
  estimate_min: z.number().int().min(1).max(1440).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});
export type AssignmentChanges = z.infer<typeof AssignmentChanges>;

export const Step = z.object({
  text: z.string().min(1).max(200),
  minutes: z.number().int().min(1).max(600).nullable(),
});
export type Step = z.infer<typeof Step>;

export const DraftCard = z.object({
  front: z.string().min(1).max(500),
  back: z.string().min(1).max(1000),
  distractors: z.array(z.string().max(1000)).max(3),
});

/**
 * One change to the student's records, made on the device when they confirm.
 * Values are as stored: weights in kilograms, dates and times local.
 */
export const Op = z.discriminatedUnion("op", [
  z.object({ op: z.literal("reopen-assignment"), id: ID }),
  z.object({ op: z.literal("remove-assignment"), id: ID }),

  z.object({ op: z.literal("add-course"), name: z.string().min(1).max(80), code: z.string().min(1).max(12) }),
  z.object({ op: z.literal("change-course"), id: ID, name: z.string().min(1).max(80).optional(), code: z.string().min(1).max(12).optional() }),
  z.object({ op: z.literal("remove-course"), id: ID }),

  z.object({ op: z.literal("add-habit"), name: z.string().min(1).max(120), days: z.number().int().min(1).max(127) }),
  z.object({ op: z.literal("change-habit"), id: ID, name: z.string().min(1).max(120).optional(), days: z.number().int().min(1).max(127).optional() }),
  z.object({ op: z.literal("remove-habit"), id: ID }),
  z.object({ op: z.literal("tick-habit"), habit_id: ID, date: DAY, done: z.boolean() }),

  z.object({
    op: z.literal("add-goal"),
    goal: z.object({
      title: z.string().min(1).max(120),
      measure: z.enum(["lift", "number", "steps", "money"]),
      exercise: z.string().max(80).nullable(),
      unit: z.string().max(24).nullable(),
      start_value: z.number().nullable(),
      target_value: z.number().nullable(),
      current_value: z.number().nullable(),
      deadline: DAY.nullable(),
      note: z.string().max(500).nullable(),
    }),
    steps: z.array(z.string().min(1).max(200)).max(30),
  }),
  z.object({
    op: z.literal("change-goal"),
    id: ID,
    title: z.string().min(1).max(120).optional(),
    target_value: z.number().optional(),
    current_value: z.number().optional(),
    /** Added to the value as it is when confirmed. */
    add: z.number().optional(),
    deadline: DAY.nullable().optional(),
    note: z.string().max(500).nullable().optional(),
    reached: z.boolean().optional(),
  }),
  z.object({ op: z.literal("remove-goal"), id: ID }),
  z.object({ op: z.literal("add-steps"), goal_id: ID, titles: z.array(z.string().min(1).max(200)).min(1).max(30) }),
  z.object({ op: z.literal("tick-step"), id: ID, done: z.boolean() }),
  z.object({ op: z.literal("remove-step"), id: ID }),

  z.object({ op: z.literal("add-cards"), deck_id: ID, cards: z.array(DraftCard).min(1).max(40) }),
  z.object({ op: z.literal("change-card"), id: ID, front: z.string().min(1).max(500).optional(), back: z.string().min(1).max(1000).optional(), distractors: z.array(z.string().max(1000)).max(3).optional() }),
  z.object({ op: z.literal("remove-card"), id: ID }),
  z.object({ op: z.literal("change-deck"), id: ID, title: z.string().min(1).max(80).optional(), course_id: ID.nullable().optional(), assignment_id: ID.nullable().optional() }),
  z.object({ op: z.literal("remove-deck"), id: ID }),

  z.object({ op: z.literal("start-focus"), minutes: z.number().int().min(1).max(180), label: z.string().max(80).nullable(), assignment_id: ID.nullable(), deck_id: ID.nullable() }),
  z.object({ op: z.literal("stop-focus") }),

  z.object({ op: z.literal("log-sleep"), night: DAY, bed_at: CLOCK, wake_at: CLOCK, quality: z.number().int().min(1).max(5).nullable() }),
  z.object({ op: z.literal("remove-sleep"), night: DAY }),

  z.object({
    op: z.literal("log-workout"),
    name: z.string().max(80).nullable(),
    day: DAY,
    start: CLOCK,
    /** Null starts one going, from the moment it is confirmed. */
    minutes: z.number().int().min(1).max(600).nullable(),
    notes: z.string().max(500).nullable(),
    routine_id: ID.nullable(),
    sets: z.array(z.object({ exercise: z.string().min(1).max(80), reps: z.number().int().min(0).max(1000).nullable(), weight_kg: z.number().min(0).max(1000).nullable() })).max(80),
  }),
  z.object({ op: z.literal("remove-workout"), id: ID }),
  z.object({
    op: z.literal("save-routine"),
    id: ID.nullable(),
    name: z.string().min(1).max(80),
    exercises: z.array(z.object({ exercise: z.string().min(1).max(80), sets: z.number().int().min(1).max(10), reps: z.number().int().min(1).max(100).nullable(), weight_kg: z.number().min(0).max(1000).nullable() })).min(1).max(20),
  }),
  z.object({ op: z.literal("remove-routine"), id: ID }),

  z.object({ op: z.literal("change-profile"), name: z.string().max(80).nullable().optional(), school: z.string().max(120).nullable().optional(), weight_unit: z.enum(["lb", "kg"]).optional() }),
]);
export type Op = z.infer<typeof Op>;

export const Proposal = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("add-assignments"), items: z.array(NewAssignment).min(1).max(15) }),
  z.object({
    kind: z.literal("change-assignment"),
    assignment_id: z.string().max(64),
    /** Its title now, to show on the card. */
    title: z.string().max(200),
    changes: AssignmentChanges,
  }),
  z.object({
    kind: z.literal("finish-assignments"),
    items: z.array(z.object({ id: z.string().max(64), title: z.string().max(200) })).min(1).max(20),
  }),
  z.object({
    kind: z.literal("save-steps"),
    assignment_id: z.string().max(64),
    title: z.string().max(200),
    steps: z.array(Step).min(2).max(12),
  }),
  z.object({
    kind: z.literal("add-deck"),
    title: z.string().min(1).max(80),
    course: z.string().max(80).nullable(),
    assignment_id: z.string().max(64).nullable(),
    cards: z.array(DraftCard).min(1).max(40),
  }),
  /** Any other change in the app, written out line by line for the card. */
  z.object({
    kind: z.literal("records"),
    /** The card's question: "Log the night of Wed, Nov 18?" */
    title: z.string().max(200),
    /** What the card says once confirmed: "Logged the night of Wed, Nov 18". */
    done: z.string().max(200),
    /** Each change, in words. */
    lines: z.array(z.string().max(400)).min(1).max(60),
    ops: z.array(Op).min(1).max(120),
  }),
]);
export type Proposal = z.infer<typeof Proposal>;

/** Something to open in the app, offered as a button under the reply. */
export type OpenTarget =
  | { kind: "quiz"; deck_id: string; title: string }
  /** Reviewing the cards that are due: one deck's, or every deck's (deck_id null). */
  | { kind: "review"; deck_id: string | null; title: string | null; due: number }
  | { kind: "notes"; topic: string | null; assignment_id: string | null };

/** One line of the streamed reply. The route sends these as newline-separated JSON. */
export type StreamEvent =
  | { type: "text"; text: string }
  /** What it is doing right now, like "Looking at your homework". */
  | { type: "status"; text: string }
  /** A change for the student to confirm. */
  | { type: "proposal"; id: string; proposal: Proposal }
  | { type: "open"; target: OpenTarget }
  | { type: "error"; message: string }
  | { type: "done" };
