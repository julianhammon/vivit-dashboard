import "server-only";

import { randomUUID } from "node:crypto";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { changeTools } from "@/lib/assistant/change-tools";
import { AssignmentChanges, DraftCard, NewAssignment, Step, type AssistantContext, type Proposal, type SnapAssignment, type Snapshot, type StreamEvent } from "@/lib/assistant/protocol";
import { readTools } from "@/lib/assistant/read-tools";

export { daysFrom, dueWords, groupHomework, type Groups } from "@/lib/assistant/words";

// The assistant's tools. Read tools (read-tools.ts) answer from the snapshot
// of everything on the student's device that their browser sent with the
// question, so only what the model asks for reaches it. Write tools change
// nothing: each sends the panel a proposal, which the student confirms or
// not, and tells the model so. Homework and new decks have their own cards
// here; every other change goes through change-tools.ts.

type Emit = (event: StreamEvent) => void;

const json = (value: unknown) => JSON.stringify(value);
const fail = (message: string) => json({ error: message });

const proposed = (what: string) => `Shown to the student as a card to confirm: ${what}. Nothing changes unless they press Confirm, so do not say it is done.`;

export function assistantTools(snapshot: Snapshot, ctx: AssistantContext, emit: Emit) {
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
    ...readTools(snapshot, ctx, emit),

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
        "Proposes saving a new deck of flashcards you wrote on a topic: one idea per card, a short question, a short answer and three plausible wrong answers. Optionally for one of their courses and a test (its id). To add cards to a deck they already have, use propose_study. They confirm first.",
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

    ...changeTools(snapshot, ctx, emit),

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
