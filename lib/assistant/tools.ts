import "server-only";

import { randomUUID } from "node:crypto";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import {
  AssignmentChanges,
  DraftCard,
  NewAssignment,
  Step,
  type AssistantContext,
  type Proposal,
  type SnapAssignment,
  type Snapshot,
  type StreamEvent,
} from "@/lib/assistant/protocol";

// The assistant's tools. Read tools answer from the snapshot the student's
// browser sent with the question, so only what the model asks for reaches it.
// Write tools change nothing: each sends the panel a proposal, which the
// student confirms or not, and tells the model so.

type Emit = (event: StreamEvent) => void;

const json = (value: unknown) => JSON.stringify(value);
const fail = (message: string) => json({ error: message });

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function utcDay(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Days from `today` to `date`, both "YYYY-MM-DD": 0 today, 1 tomorrow, -1 yesterday. */
export function daysFrom(today: string, date: string): number {
  return utcDay(date) - utcDay(today);
}

function clock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Fri, Nov 20 at 5:00 PM". */
export function dueWords(date: string | null, time: string | null): string | null {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  return `${WEEKDAY[day.getUTCDay()]}, ${MONTH[m - 1]} ${d}${time ? ` at ${clock(time)}` : ""}`;
}

export type Groups = Record<"overdue" | "due_today" | "next_7_days" | "later" | "no_date" | "done_recently", SnapAssignment[]>;

/** Sorts the snapshot's homework the way Needs attention does, on the student's own clock. */
export function groupHomework(items: SnapAssignment[], ctx: Pick<AssistantContext, "today" | "time">): Groups {
  const groups: Groups = { overdue: [], due_today: [], next_7_days: [], later: [], no_date: [], done_recently: [] };
  for (const a of items) {
    if (a.status === "done") groups.done_recently.push(a);
    else if (!a.due_date) groups.no_date.push(a);
    else if (a.due_date < ctx.today || (a.due_date === ctx.today && a.due_time !== null && a.due_time < ctx.time)) groups.overdue.push(a);
    else if (a.due_date === ctx.today) groups.due_today.push(a);
    else if (daysFrom(ctx.today, a.due_date) <= 7) groups.next_7_days.push(a);
    else groups.later.push(a);
  }
  const byDue = (a: SnapAssignment, b: SnapAssignment) =>
    (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99");
  for (const list of Object.values(groups)) list.sort(byDue);
  return groups;
}

function brief(a: SnapAssignment) {
  return {
    id: a.id,
    title: a.title,
    course: a.course,
    kind: a.kind,
    due: dueWords(a.due_date, a.due_time),
    estimate_min: a.estimate_min,
    status: a.status,
    notes: a.notes,
  };
}

const proposed = (what: string) => `Shown to the student as a card to confirm: ${what}. Nothing changes unless they press Confirm, so do not say it is done.`;

export function assistantTools(snapshot: Snapshot, ctx: AssistantContext, emit: Emit) {
  const status = (text: string) => emit({ type: "status", text });
  const propose = (proposal: Proposal) => emit({ type: "proposal", id: randomUUID(), proposal });
  const byId = new Map(snapshot.assignments.map((a) => [a.id, a]));

  /** One of their course names, or null; matches a name or a code, ignoring case. */
  function course(name: string | null | undefined): { name: string | null; unknown: string | null } {
    if (!name) return { name: null, unknown: null };
    const key = name.trim().toLowerCase();
    const found = snapshot.courses.find((c) => c.name.toLowerCase() === key || c.code.toLowerCase() === key);
    return found ? { name: found.name, unknown: null } : { name: null, unknown: name };
  }

  return [
    betaZodTool({
      name: "get_homework",
      description:
        "The student's homework, tests, quizzes, projects and reading, grouped as overdue, due today, next 7 days, later and no date, each with its id, course, due time, estimate and notes. Also their course names.",
      inputSchema: z.object({
        include_done: z.boolean().optional().describe("Also list what they finished in the last two weeks"),
      }),
      eager_input_streaming: true,
      run: async ({ include_done }) => {
        status("Looking at your homework");
        const g = groupHomework(snapshot.assignments, ctx);
        return json({
          overdue: g.overdue.map(brief),
          due_today: g.due_today.map(brief),
          next_7_days: g.next_7_days.map(brief),
          later: g.later.map(brief),
          no_date: g.no_date.map(brief),
          done_recently: include_done ? g.done_recently.map(brief) : undefined,
          courses: snapshot.courses.map((c) => `${c.name} (${c.code})`),
        });
      },
    }),

    betaZodTool({
      name: "get_habits_and_goals",
      description: "The student's habits (which are due and done today, and their streaks) and their long-term goals (progress, deadline and whether they are on track).",
      inputSchema: z.object({}),
      eager_input_streaming: true,
      run: async () => {
        status("Looking at your habits and goals");
        return json({ habits: snapshot.habits, goals: snapshot.goals });
      },
    }),

    betaZodTool({
      name: "get_campus_xp",
      description:
        "The student's Campus XP, worked out on their device from the work they put in, never from grades: level, XP to the next level, XP this week, how many days in a row they have earned some, this week's three challenges with progress, the badges earned and the three closest to being earned.",
      inputSchema: z.object({}),
      eager_input_streaming: true,
      run: async () => {
        status("Looking at your Campus XP");
        return json(snapshot.xp ?? { unavailable: "Campus XP was not sent with this question. Ask the student to reload the app." });
      },
    }),

    betaZodTool({
      name: "get_decks",
      description:
        "The student's flashcard decks, with ids, card counts, how many cards are due for review, how well the deck is known (known: average chance of recall, 0 to 1) and the test each is for.",
      inputSchema: z.object({}),
      eager_input_streaming: true,
      run: async () => {
        status("Looking at your flashcards");
        return json({
          decks: snapshot.decks.map((d) => ({ ...d, test: d.assignment_id ? (byId.get(d.assignment_id)?.title ?? null) : null })),
        });
      },
    }),

    betaZodTool({
      name: "propose_assignments",
      description: "Proposes adding homework, tests, quizzes, projects or reading they described. They confirm before anything is added.",
      inputSchema: z.object({ items: z.array(NewAssignment).min(1).max(15) }),
      eager_input_streaming: true,
      run: async ({ items }) => {
        const unknown: string[] = [];
        const fixed = items.map((item) => {
          const c = course(item.course);
          if (c.unknown) unknown.push(c.unknown);
          return { ...item, course: c.name, due_time: item.due_date ? item.due_time : null };
        });
        propose({ kind: "add-assignments", items: fixed });
        const note = unknown.length ? ` No course matched ${unknown.map((u) => `"${u}"`).join(", ")}, so those have none.` : "";
        return proposed(`add ${fixed.length === 1 ? `"${fixed[0].title}"` : `${fixed.length} items`}`) + note;
      },
    }),

    betaZodTool({
      name: "propose_change",
      description: "Proposes changing one assignment: its title, course, type, due date or time, estimate, or notes. Needs its id from get_homework. They confirm before it changes.",
      inputSchema: z.object({ assignment_id: z.string(), changes: AssignmentChanges }),
      eager_input_streaming: true,
      run: async ({ assignment_id, changes }) => {
        const current = byId.get(assignment_id);
        if (!current) return fail("No assignment has that id. Call get_homework for the ids.");
        const fixed = { ...changes };
        let note = "";
        if (changes.course !== undefined) {
          const c = course(changes.course);
          fixed.course = c.name;
          if (c.unknown) note = ` No course matched "${c.unknown}", so it would have none.`;
        }
        if (Object.keys(fixed).length === 0) return fail("Nothing to change.");
        propose({ kind: "change-assignment", assignment_id, title: current.title, changes: fixed });
        return proposed(`change "${current.title}"`) + note;
      },
    }),

    betaZodTool({
      name: "propose_finish",
      description: "Proposes marking assignments as done. Needs their ids from get_homework. They confirm first.",
      inputSchema: z.object({ assignment_ids: z.array(z.string()).min(1).max(20) }),
      eager_input_streaming: true,
      run: async ({ assignment_ids }) => {
        const found = assignment_ids.map((id) => byId.get(id)).filter((a): a is SnapAssignment => Boolean(a));
        if (found.length === 0) return fail("None of those ids is an assignment. Call get_homework for the ids.");
        propose({ kind: "finish-assignments", items: found.map((a) => ({ id: a.id, title: a.title })) });
        return proposed(`mark ${found.length === 1 ? `"${found[0].title}"` : `${found.length} items`} done`);
      },
    }),

    betaZodTool({
      name: "propose_steps",
      description: "Proposes saving a breakdown of one assignment into steps, with minutes for each, to its notes. Needs its id from get_homework. They confirm first.",
      inputSchema: z.object({ assignment_id: z.string(), steps: z.array(Step).min(2).max(12) }),
      eager_input_streaming: true,
      run: async ({ assignment_id, steps }) => {
        const current = byId.get(assignment_id);
        if (!current) return fail("No assignment has that id. Call get_homework for the ids.");
        propose({ kind: "save-steps", assignment_id, title: current.title, steps });
        return proposed(`save ${steps.length} steps to "${current.title}"`);
      },
    }),

    betaZodTool({
      name: "propose_flashcards",
      description:
        "Proposes saving a deck of flashcards you wrote on a topic: one idea per card, a short question, a short answer and three plausible wrong answers. Optionally for one of their courses and a test (its id). They confirm first.",
      inputSchema: z.object({
        title: z.string().min(1).max(80),
        course: z.string().max(80).nullable(),
        assignment_id: z.string().nullable().describe("The test or quiz the deck is for, from get_homework, or null"),
        cards: z.array(DraftCard).min(1).max(40),
      }),
      eager_input_streaming: true,
      run: async ({ title, course: courseName, assignment_id, cards }) => {
        const c = course(courseName);
        const test = assignment_id && byId.has(assignment_id) ? assignment_id : null;
        propose({ kind: "add-deck", title, course: c.name, assignment_id: test, cards });
        return proposed(`save ${cards.length} flashcards as "${title}"`);
      },
    }),

    betaZodTool({
      name: "open_quiz",
      description: "Offers a button that starts a multiple-choice quiz on one of their decks. Needs the deck id from get_decks.",
      inputSchema: z.object({ deck_id: z.string() }),
      eager_input_streaming: true,
      run: async ({ deck_id }) => {
        const deck = snapshot.decks.find((d) => d.id === deck_id);
        if (!deck) return fail("No deck has that id. Call get_decks for the ids.");
        emit({ type: "open", target: { kind: "quiz", deck_id, title: deck.title } });
        return `A button to start the quiz on "${deck.title}" is shown under your reply.`;
      },
    }),

    betaZodTool({
      name: "open_review",
      description: "Offers a button that starts reviewing the flashcards that are due (spaced repetition): one deck's (its id from get_decks), or every deck's (null).",
      inputSchema: z.object({ deck_id: z.string().nullable() }),
      eager_input_streaming: true,
      run: async ({ deck_id }) => {
        const deck = deck_id ? snapshot.decks.find((d) => d.id === deck_id) : null;
        if (deck_id && !deck) return fail("No deck has that id. Call get_decks for the ids.");
        const due = deck ? deck.due : snapshot.decks.reduce((n, d) => n + d.due, 0);
        if (due === 0) return "Nothing is due for review right now. Say so, and suggest a quiz instead.";
        emit({ type: "open", target: { kind: "review", deck_id: deck?.id ?? null, title: deck?.title ?? null, due } });
        return `A button to review ${due} ${due === 1 ? "card" : "cards"} is shown under your reply.`;
      },
    }),

    betaZodTool({
      name: "open_notes",
      description: "Offers a button that opens the screen for making flashcards from their own notes or a photo of a page, optionally for one test (its id).",
      inputSchema: z.object({
        topic: z.string().max(160).nullable().describe("What the cards are for, like \"Biology test, Thursday the 19th\""),
        assignment_id: z.string().nullable(),
      }),
      eager_input_streaming: true,
      run: async ({ topic, assignment_id }) => {
        emit({ type: "open", target: { kind: "notes", topic, assignment_id: assignment_id && byId.has(assignment_id) ? assignment_id : null } });
        return "A button to make flashcards from their notes is shown under your reply.";
      },
    }),
  ];
}
