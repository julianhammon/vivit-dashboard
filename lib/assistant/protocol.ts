// What passes between the assistant panel and its server route. Free of
// server-only and browser-only imports, so both sides share it.
//
// The student's data lives in their browser, so each question carries a
// small snapshot of it. The server's tools read from that snapshot, and only
// what a tool returns reaches the model. The assistant cannot change
// anything: it proposes, the panel shows each proposal with Confirm, and
// only the student's press changes their data.

import { z } from "zod";
import { KINDS } from "@/lib/data/types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const DATE = z.string().regex(ISO_DATE).describe("A date, YYYY-MM-DD, in the student's time zone");
export const TIME = z.string().regex(/^\d{2}:\d{2}$/).describe("A time, HH:MM, 24-hour");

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
  time: z.string().regex(/^\d{2}:\d{2}$/),
  timezone: z.string().max(64),
  /** The view on screen, like "Homework". */
  view: z.string().max(60).nullable(),
  /** The assignment the question is about, when it was asked from one. */
  focus: z.string().max(64).nullable(),
});
export type AssistantContext = z.infer<typeof AssistantContext>;

// ── The snapshot ───────────────────────────────────────────────────────────

export const SnapAssignment = z.object({
  id: z.string().max(64),
  title: z.string().max(200),
  /** The course's name, when it has one. */
  course: z.string().max(80).nullable(),
  kind: z.enum(KINDS),
  due_date: z.string().regex(ISO_DATE).nullable(),
  /** "17:00", or null for "by the end of the day". */
  due_time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  estimate_min: z.number().int().nullable(),
  status: z.enum(["todo", "doing", "done"]),
  notes: z.string().max(600).nullable(),
});
export type SnapAssignment = z.infer<typeof SnapAssignment>;

export const Snapshot = z.object({
  courses: z.array(z.object({ name: z.string().max(80), code: z.string().max(12) })).max(30),
  /** Open work, and work finished in the last two weeks. */
  assignments: z.array(SnapAssignment).max(200),
  habits: z
    .array(
      z.object({
        name: z.string().max(120),
        /** "Every day", "Mon, Wed, Fri". */
        days: z.string().max(60),
        due_today: z.boolean(),
        done_today: z.boolean(),
        streak: z.number().int(),
      }),
    )
    .max(30),
  goals: z
    .array(
      z.object({
        title: z.string().max(120),
        /** "7 of 12 books", "1 of 4 steps done". */
        progress: z.string().max(80),
        deadline: z.string().regex(ISO_DATE).nullable(),
        /** "ahead", "on track" or "behind", when it has a deadline. */
        pace: z.string().max(20).nullable(),
      }),
    )
    .max(30),
  decks: z
    .array(
      z.object({
        id: z.string().max(64),
        title: z.string().max(80),
        cards: z.number().int(),
        /** Cards due for review now. */
        due: z.number().int().min(0),
        /** Average chance of recall across its cards, 0 to 1; null with no cards. */
        known: z.number().min(0).max(1).nullable(),
        /** The test it is for. */
        assignment_id: z.string().max(64).nullable(),
      }),
    )
    .max(60),
  /** Campus XP, worked out on the device: points for effort, never grades. Optional, so an app open since before it still gets answers. */
  xp: z
    .object({
      level: z.number().int().min(1),
      total_xp: z.number().int().min(0),
      xp_to_next_level: z.number().int().min(0),
      this_week_xp: z.number().int().min(0),
      streak_days: z.number().int().min(0),
      /** This week's three challenges: "Answer 100 flashcards", "45 / 100". */
      challenges: z.array(z.object({ title: z.string().max(80), progress: z.string().max(40), done: z.boolean() })).max(3),
      badges_earned: z.array(z.string().max(40)).max(40),
      /** The badges closest to being earned. */
      next_badges: z.array(z.object({ title: z.string().max(40), how: z.string().max(80), progress: z.string().max(40) })).max(3),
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
