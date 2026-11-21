import "server-only";

import { randomUUID } from "node:crypto";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { DATE, DraftCard, TIME, type AssistantContext, type Op, type Proposal, type SnapGoal, type Snapshot, type StreamEvent } from "@/lib/assistant/protocol";
import { addDays, clockWords, dayWords, daysFrom, dueWords, plural, quoted } from "@/lib/assistant/words";
import { courseCode, uniqueCode } from "@/lib/domain/course-code";
import { formatMoney } from "@/lib/domain/goals";
import { describeDays } from "@/lib/domain/habits";
import { QUALITY_LABEL, formatSleep, minutesAsleep, sleepProblem } from "@/lib/domain/sleep";
import { liftToKg } from "@/lib/domain/workouts";

// The assistant's tools for changing anything else in the app: homework
// taken back or removed, courses, habits and their ticks, goals and their
// steps, flashcards and decks, the focus timer, sleep, workouts and routines,
// and settings. None of them changes anything. Each checks what the model
// asked for against the snapshot, writes the change out in plain words, and
// sends the panel one card to confirm. The ops on the card are what the
// device runs when the student presses Confirm.

type Emit = (event: StreamEvent) => void;
type Line = { ask: string; done: string };
type Unit = "lb" | "kg";

const json = (value: unknown) => JSON.stringify(value);
const fail = (message: string) => json({ error: message });

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const Weekday = z.enum(WEEKDAYS);
/** How far back a habit can be ticked, as on the habit grid: today and the 13 days before. */
const TICK_DAYS = 14;

/** Weekdays as the bits habits keep: Sunday 1, Monday 2 ... Saturday 64. */
export function daysMask(days: readonly (typeof WEEKDAYS)[number][]): number {
  return days.reduce((mask, d) => mask | (1 << WEEKDAYS.indexOf(d)), 0);
}

const kgFrom = (value: number, unit: Unit) => Math.round(liftToKg(value, unit) * 100) / 100;

/** "every day", "on weekdays", "on Mon, Wed, Fri". */
export function daysWords(mask: number): string {
  const words = describeDays(mask);
  if (words === "Every day") return "every day";
  if (words === "Weekdays" || words === "Weekends") return `on ${words.toLowerCase()}`;
  return `on ${words}`;
}

/** A goal's value in the student's units: "$140", "185 lb", "7 books". */
function goalAmount(goal: Pick<SnapGoal, "measure" | "unit">, value: number | null | undefined, unit: Unit): string {
  if (value === null || value === undefined) return "nothing yet";
  if (goal.measure === "money") return formatMoney(value);
  if (goal.measure === "lift") return `${value.toLocaleString("en-US")} ${unit}`;
  return `${(Math.round(value * 100) / 100).toLocaleString("en-US")}${goal.unit ? ` ${goal.unit}` : ""}`;
}

/** Sets in a line: "Bench press 3 sets (8, 8, 6 reps) at 135 lb; Squat 5 reps". */
export function setsWords(sets: { exercise: string; reps: number | null; weight: number | null }[], unit: Unit): string {
  const groups: { exercise: string; reps: (number | null)[]; weights: Set<number> }[] = [];
  for (const s of sets) {
    const last = groups.at(-1);
    const group = last && last.exercise.toLowerCase() === s.exercise.trim().toLowerCase() ? last : null;
    const g = group ?? { exercise: s.exercise.trim(), reps: [], weights: new Set<number>() };
    if (!group) groups.push(g);
    g.reps.push(s.reps);
    if (s.weight !== null) g.weights.add(s.weight);
  }
  return groups
    .map((g) => {
      const reps = g.reps.filter((r): r is number => r !== null);
      const repsText = reps.length ? ` (${reps.join(", ")} ${reps.length === 1 && reps[0] === 1 ? "rep" : "reps"})` : "";
      const weight = g.weights.size ? ` at ${[...g.weights].map((w) => w.toLocaleString("en-US")).join("/")} ${unit}` : "";
      return `${g.exercise} ${plural(g.reps.length, "set")}${repsText}${weight}`;
    })
    .join("; ");
}

/** One card for the student: the question, what it says once done, a line per change, and the ops to run. */
export function recordsCard(lines: Line[], ops: Op[], group?: Line): Proposal {
  const title = lines.length === 1 ? `${lines[0].ask}?` : `${group?.ask ?? `Make these ${lines.length} changes`}?`;
  const done = lines.length === 1 ? lines[0].done : (group?.done ?? `Made ${lines.length} changes`);
  return { kind: "records", title: title.slice(0, 200), done: done.slice(0, 200), lines: lines.map((l) => l.ask.slice(0, 400)), ops };
}

export function changeTools(snapshot: Snapshot, ctx: AssistantContext, emit: Emit) {
  const unit: Unit = snapshot.profile?.weight_unit ?? "lb";
  const yesterday = addDays(ctx.today, -1);
  const byAssignment = new Map(snapshot.assignments.map((a) => [a.id, a]));
  const byCourse = new Map(snapshot.courses.flatMap((c) => (c.id ? [[c.id, c] as const] : [])));
  const byHabit = new Map(snapshot.habits.flatMap((h) => (h.id ? [[h.id, h] as const] : [])));
  const byGoal = new Map(snapshot.goals.flatMap((g) => (g.id ? [[g.id, g] as const] : [])));
  const byDeck = new Map(snapshot.decks.map((d) => [d.id, d]));
  const byCard = new Map(snapshot.decks.flatMap((d) => (d.card_list ?? []).map((c) => [c.id, { card: c, deck: d }] as const)));
  const byWorkout = new Map((snapshot.workouts ?? []).map((w) => [w.id, w]));
  const byRoutine = new Map((snapshot.routines ?? []).map((r) => [r.id, r]));

  /** Sends the card, or says why there is none. */
  function offer(lines: Line[], ops: Op[], notes: string[] = [], group?: Line): string {
    if (ops.length === 0) return fail(notes.length ? notes.join(" ") : "Nothing to change.");
    emit({ type: "proposal", id: randomUUID(), proposal: recordsCard(lines, ops, group) });
    const what = lines.map((l) => l.ask).join("; ");
    return `Shown to the student as a card to confirm: ${what}. Nothing changes unless they press Confirm, so do not say it is done.${notes.length ? ` Note: ${notes.join(" ")}` : ""}`;
  }

  /** "last night", "tonight", or "the night of Wed, Nov 18". */
  const nightWords = (night: string) => (night === yesterday ? "last night" : night === ctx.today ? "tonight" : `the night of ${dueWords(night, null)}`);

  /** A course id from a name or code; undefined when none matches. */
  function courseIdFor(name: string): string | undefined {
    const key = name.trim().toLowerCase();
    return snapshot.courses.find((c) => c.name.toLowerCase() === key || c.code.toLowerCase() === key)?.id;
  }

  return [
    betaZodTool({
      name: "propose_reopen_or_remove",
      description: "Proposes marking finished homework as not done again, or removing homework. Needs ids from get_homework. They confirm first, and can undo it.",
      inputSchema: z.object({
        reopen: z.array(z.string()).max(20).optional().describe("Ids of finished items to mark not done"),
        remove: z.array(z.string()).max(20).optional().describe("Ids of items to remove"),
      }),
      eager_input_streaming: true,
      run: async ({ reopen = [], remove = [] }) => {
        const lines: Line[] = [];
        const ops: Op[] = [];
        const notes: string[] = [];
        for (const id of reopen) {
          const a = byAssignment.get(id);
          if (!a) return fail(`No assignment has the id ${id}. Call get_homework for the ids.`);
          if (a.status !== "done") {
            notes.push(`${quoted(a.title)} is not finished, so it was left out.`);
            continue;
          }
          ops.push({ op: "reopen-assignment", id });
          lines.push({ ask: `Mark ${quoted(a.title)} not done`, done: `Marked ${quoted(a.title)} not done` });
        }
        for (const id of remove) {
          const a = byAssignment.get(id);
          if (!a) return fail(`No assignment has the id ${id}. Call get_homework for the ids.`);
          ops.push({ op: "remove-assignment", id });
          lines.push({ ask: `Remove ${quoted(a.title)}`, done: `Removed ${quoted(a.title)}` });
        }
        return offer(lines, ops, notes);
      },
    }),

    betaZodTool({
      name: "propose_courses",
      description: "Proposes adding courses, renaming them or changing their codes, or removing them (their homework stays, without the course). Course ids come from get_overview. They confirm first.",
      inputSchema: z.object({
        add: z
          .array(z.object({ name: z.string().min(1).max(80), code: z.string().min(1).max(12).nullable().optional().describe("A short code like CHM; leave out to make one from the name") }))
          .max(12)
          .optional(),
        change: z.array(z.object({ course_id: z.string(), name: z.string().min(1).max(80).optional(), code: z.string().min(1).max(12).optional() })).max(12).optional(),
        remove: z.array(z.string()).max(12).optional().describe("Course ids"),
      }),
      eager_input_streaming: true,
      run: async ({ add = [], change = [], remove = [] }) => {
        const lines: Line[] = [];
        const ops: Op[] = [];
        const notes: string[] = [];
        const taken = snapshot.courses.map((c) => c.code.toUpperCase());
        for (const c of add) {
          const name = c.name.trim();
          if (snapshot.courses.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
            notes.push(`They already have ${quoted(name)}.`);
            continue;
          }
          const code = (c.code?.trim() || uniqueCode(courseCode(name), taken)).toUpperCase().slice(0, 12);
          taken.push(code);
          ops.push({ op: "add-course", name, code });
          lines.push({ ask: `Add the course ${quoted(name)} (${code})`, done: `Added the course ${quoted(name)}` });
        }
        for (const c of change) {
          const current = byCourse.get(c.course_id);
          if (!current) return fail("No course has that id. Call get_overview for the ids.");
          const name = c.name?.trim();
          const code = c.code?.trim().toUpperCase();
          if (!name && !code) continue;
          ops.push({ op: "change-course", id: c.course_id, ...(name ? { name } : {}), ...(code ? { code } : {}) });
          const parts = [name && name !== current.name ? `rename it ${quoted(name)}` : null, code ? `code ${code}` : null].filter(Boolean);
          lines.push({ ask: `${quoted(current.name)}: ${parts.join(", ")}`, done: `Changed ${quoted(current.name)}` });
        }
        for (const id of remove) {
          const current = byCourse.get(id);
          if (!current) return fail("No course has that id. Call get_overview for the ids.");
          ops.push({ op: "remove-course", id });
          lines.push({ ask: `Remove the course ${quoted(current.name)} (its homework stays)`, done: `Removed the course ${quoted(current.name)}` });
        }
        return offer(lines, ops, notes);
      },
    }),

    betaZodTool({
      name: "propose_habits",
      description:
        "Proposes adding habits, changing a habit's name or days, stopping tracking one (its history is kept), or ticking habits off, or taking a tick back, for today or any of the 13 days before. Habit ids come from get_habits. They confirm first.",
      inputSchema: z.object({
        add: z
          .array(z.object({ name: z.string().min(1).max(120), days: z.array(Weekday).min(1).max(7).describe("The weekdays it is due; all seven for every day") }))
          .max(10)
          .optional(),
        change: z.array(z.object({ habit_id: z.string(), name: z.string().min(1).max(120).optional(), days: z.array(Weekday).min(1).max(7).optional() })).max(10).optional(),
        remove: z.array(z.string()).max(10).optional().describe("Habit ids to stop tracking"),
        tick: z
          .array(z.object({ habit_id: z.string(), date: DATE.describe("Today or one of the 13 days before"), done: z.boolean().describe("true ticks it off; false takes the tick back") }))
          .max(60)
          .optional(),
      }),
      eager_input_streaming: true,
      run: async ({ add = [], change = [], remove = [], tick = [] }) => {
        const lines: Line[] = [];
        const ops: Op[] = [];
        const notes: string[] = [];
        for (const h of add) {
          const name = h.name.trim();
          if (snapshot.habits.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
            notes.push(`They already have the habit ${quoted(name)}.`);
            continue;
          }
          const mask = daysMask(h.days);
          ops.push({ op: "add-habit", name, days: mask });
          lines.push({ ask: `Add the habit ${quoted(name)}, ${daysWords(mask)}`, done: `Added the habit ${quoted(name)}` });
        }
        for (const c of change) {
          const habit = byHabit.get(c.habit_id);
          if (!habit) return fail("No habit has that id. Call get_habits for the ids.");
          const name = c.name?.trim();
          const mask = c.days ? daysMask(c.days) : undefined;
          if (!name && mask === undefined) continue;
          ops.push({ op: "change-habit", id: c.habit_id, ...(name ? { name } : {}), ...(mask !== undefined ? { days: mask } : {}) });
          const parts = [name ? `rename it ${quoted(name)}` : null, mask !== undefined ? `due ${daysWords(mask)}` : null].filter(Boolean);
          lines.push({ ask: `${quoted(habit.name)}: ${parts.join(", ")}`, done: `Changed ${quoted(habit.name)}` });
        }
        for (const id of remove) {
          const habit = byHabit.get(id);
          if (!habit) return fail("No habit has that id. Call get_habits for the ids.");
          ops.push({ op: "remove-habit", id });
          lines.push({ ask: `Stop tracking ${quoted(habit.name)} (its history is kept)`, done: `Stopped tracking ${quoted(habit.name)}` });
        }
        for (const t of tick) {
          const habit = byHabit.get(t.habit_id);
          if (!habit) return fail("No habit has that id. Call get_habits for the ids.");
          const back = daysFrom(ctx.today, t.date);
          if (back > 0 || back <= -TICK_DAYS) return fail(`Habits can be ticked for today or up to ${TICK_DAYS - 1} days back, not ${t.date}.`);
          const done = habit.done_on ? new Set(habit.done_on).has(t.date) || (t.date === ctx.today && habit.done_today) : null;
          const when = dayWords(t.date, ctx.today);
          if (done === t.done) {
            notes.push(`${quoted(habit.name)} is already ${t.done ? "ticked" : "not ticked"} for ${when}.`);
            continue;
          }
          ops.push({ op: "tick-habit", habit_id: t.habit_id, date: t.date, done: t.done });
          lines.push(
            t.done
              ? { ask: `Tick off ${quoted(habit.name)} for ${when}`, done: `Ticked off ${quoted(habit.name)} for ${when}` }
              : { ask: `Take back the tick on ${quoted(habit.name)} for ${when}`, done: `Took back the tick on ${quoted(habit.name)} for ${when}` },
          );
        }
        const allTicks = ops.length > 1 && ops.every((o) => o.op === "tick-habit" && o.done);
        return offer(lines, ops, notes, allTicks ? { ask: `Tick off these ${ops.length}`, done: `Ticked off ${ops.length}` } : undefined);
      },
    }),

    betaZodTool({
      name: "propose_goals",
      description:
        "Proposes adding long-term goals, changing one (title, target, its value or an amount to add, deadline, note, or marking it reached), removing one, or adding, ticking off, unticking or removing a goal's steps. Goal and step ids come from get_goals. They confirm first.",
      inputSchema: z.object({
        add: z
          .array(
            z.object({
              title: z.string().min(1).max(120),
              measure: z
                .enum(["number", "steps", "money", "lift"])
                .describe("number: a count kept by hand, like books read; steps: a list of steps to tick off; money: savings in dollars; lift: the heaviest weight for one exercise, which follows their workouts"),
              target: z.number().positive().nullable().describe("The number, dollars or weight (in the student's weight unit) to reach; null for steps"),
              current: z.number().min(0).nullable().optional().describe("Where they are now, for a number or money goal"),
              unit: z.string().max(24).nullable().optional().describe("What a number goal counts, like \"books\""),
              exercise: z.string().max(80).nullable().optional().describe("For a lift goal, like \"Bench press\""),
              deadline: DATE.nullable().optional(),
              note: z.string().max(500).nullable().optional(),
              steps: z.array(z.string().min(1).max(200)).max(30).optional().describe("For a steps goal: the steps, in order"),
            }),
          )
          .max(5)
          .optional(),
        change: z
          .array(
            z.object({
              goal_id: z.string(),
              title: z.string().min(1).max(120).optional(),
              target: z.number().positive().optional().describe("In the goal's own units; a lift in the student's weight unit"),
              set_current: z.number().min(0).optional().describe("A new value, for a number or money goal"),
              add_amount: z.number().optional().describe("An amount to add to a number or money goal, like 20 for $20 saved; negative takes some away"),
              deadline: DATE.nullable().optional(),
              note: z.string().max(500).nullable().optional(),
              reached: z.boolean().optional().describe("true marks it reached; false marks it not reached"),
            }),
          )
          .max(10)
          .optional(),
        remove: z.array(z.string()).max(10).optional().describe("Goal ids"),
        steps: z
          .array(
            z.object({
              goal_id: z.string(),
              add: z.array(z.string().min(1).max(200)).max(20).optional(),
              tick: z.array(z.string()).max(30).optional().describe("Step ids to tick off"),
              untick: z.array(z.string()).max(30).optional(),
              remove: z.array(z.string()).max(30).optional(),
            }),
          )
          .max(10)
          .optional(),
      }),
      eager_input_streaming: true,
      run: async ({ add = [], change = [], remove = [], steps = [] }) => {
        const lines: Line[] = [];
        const ops: Op[] = [];
        const notes: string[] = [];
        for (const g of add) {
          const title = g.title.trim();
          const exercise = g.exercise?.trim() || null;
          if (g.measure !== "steps" && !g.target) return fail(`${quoted(title)} needs a target.`);
          if (g.measure === "lift" && !exercise) return fail(`${quoted(title)} is a lift goal, so it needs the exercise, like Bench press.`);
          const titles = (g.steps ?? []).map((s) => s.trim()).filter(Boolean);
          if (g.measure === "steps" && titles.length === 0) return fail(`${quoted(title)} is a steps goal, so it needs its steps.`);
          const best = exercise ? snapshot.bests?.find((b) => b.exercise.toLowerCase() === exercise.toLowerCase())?.best_weight : null;
          const target = g.target ?? null;
          const current = g.measure === "number" || g.measure === "money" ? (g.current ?? 0) : null;
          ops.push({
            op: "add-goal",
            goal: {
              title,
              measure: g.measure,
              exercise: g.measure === "lift" ? exercise : null,
              unit: g.measure === "number" ? g.unit?.trim().slice(0, 24) || null : null,
              start_value: g.measure === "steps" ? null : g.measure === "lift" ? kgFrom(best ?? 0, unit) : 0,
              target_value: g.measure === "steps" || target === null ? null : g.measure === "lift" ? kgFrom(target, unit) : target,
              current_value: current,
              deadline: g.deadline ?? null,
              note: g.note?.trim().slice(0, 500) || null,
            },
            steps: g.measure === "steps" ? titles : [],
          });
          const shape = { measure: g.measure, unit: g.unit ?? null };
          const by = g.deadline ? ` by ${dueWords(g.deadline, null)}` : "";
          const what =
            g.measure === "steps"
              ? `with ${plural(titles.length, "step")}: ${titles.join("; ")}`
              : g.measure === "lift"
                ? `${exercise} to ${goalAmount(shape, target, unit)}`
                : `${goalAmount(shape, current, unit)} of ${goalAmount(shape, target, unit)}`;
          lines.push({ ask: `Add the ${g.measure === "money" ? "savings goal" : g.measure === "steps" ? "project" : "goal"} ${quoted(title)}: ${what}${by}`, done: `Added the goal ${quoted(title)}` });
        }
        for (const c of change) {
          const goal = byGoal.get(c.goal_id);
          if (!goal) return fail("No goal has that id. Call get_goals for the ids.");
          const valued = goal.measure === "number" || goal.measure === "money";
          if ((c.set_current !== undefined || c.add_amount !== undefined) && !valued) {
            return fail(`${quoted(goal.title)} is not a number or money goal: a lift follows the workouts, and a steps goal its steps.`);
          }
          const op: Extract<Op, { op: "change-goal" }> = { op: "change-goal", id: c.goal_id };
          const parts: string[] = [];
          if (c.title && c.title.trim() !== goal.title) {
            op.title = c.title.trim();
            parts.push(`rename it ${quoted(op.title)}`);
          }
          if (c.target !== undefined) {
            op.target_value = goal.measure === "lift" ? kgFrom(c.target, unit) : c.target;
            parts.push(`target ${goalAmount(goal, c.target, unit)}`);
          }
          if (c.set_current !== undefined) {
            op.current_value = c.set_current;
            parts.push(`set it to ${goalAmount(goal, c.set_current, unit)}`);
          } else if (c.add_amount !== undefined && c.add_amount !== 0) {
            op.add = c.add_amount;
            const after = (goal.current ?? 0) + c.add_amount;
            parts.push(`${c.add_amount > 0 ? "add" : "take away"} ${goalAmount(goal, Math.abs(c.add_amount), unit)}, making ${goalAmount(goal, after, unit)} of ${goalAmount(goal, goal.target, unit)}`);
          }
          if (c.deadline !== undefined) {
            op.deadline = c.deadline;
            parts.push(c.deadline ? `deadline ${dueWords(c.deadline, null)}` : "no deadline");
          }
          if (c.note !== undefined) {
            op.note = c.note?.trim().slice(0, 500) || null;
            parts.push(op.note ? `note: ${op.note}` : "no note");
          }
          if (c.reached !== undefined && c.reached !== Boolean(goal.reached_on)) {
            op.reached = c.reached;
            parts.push(c.reached ? "mark it reached" : "mark it not reached");
          }
          if (parts.length === 0) continue;
          ops.push(op);
          lines.push({ ask: `${quoted(goal.title)}: ${parts.join(", ")}`, done: `Updated ${quoted(goal.title)}` });
        }
        for (const id of remove) {
          const goal = byGoal.get(id);
          if (!goal) return fail("No goal has that id. Call get_goals for the ids.");
          ops.push({ op: "remove-goal", id });
          lines.push({ ask: `Remove the goal ${quoted(goal.title)}`, done: `Removed the goal ${quoted(goal.title)}` });
        }
        for (const s of steps) {
          const goal = byGoal.get(s.goal_id);
          if (!goal) return fail("No goal has that id. Call get_goals for the ids.");
          const own = new Map((goal.steps ?? []).map((x) => [x.id, x]));
          const added = (s.add ?? []).map((t) => t.trim()).filter(Boolean);
          if (added.length) {
            ops.push({ op: "add-steps", goal_id: s.goal_id, titles: added });
            lines.push({ ask: `${quoted(goal.title)}: add ${plural(added.length, "step")}: ${added.join("; ")}`, done: `Added ${plural(added.length, "step")} to ${quoted(goal.title)}` });
          }
          for (const [ids, done] of [
            [s.tick ?? [], true],
            [s.untick ?? [], false],
          ] as const) {
            for (const id of ids) {
              const step = own.get(id);
              if (!step) return fail(`No step of ${quoted(goal.title)} has the id ${id}. Call get_goals for the ids.`);
              if (Boolean(step.done_on) === done) {
                notes.push(`${quoted(step.title)} is already ${done ? "done" : "not done"}.`);
                continue;
              }
              ops.push({ op: "tick-step", id, done });
              lines.push(done ? { ask: `${quoted(goal.title)}: tick off ${quoted(step.title)}`, done: `Ticked off ${quoted(step.title)}` } : { ask: `${quoted(goal.title)}: untick ${quoted(step.title)}`, done: `Unticked ${quoted(step.title)}` });
            }
          }
          for (const id of s.remove ?? []) {
            const step = own.get(id);
            if (!step) return fail(`No step of ${quoted(goal.title)} has the id ${id}. Call get_goals for the ids.`);
            ops.push({ op: "remove-step", id });
            lines.push({ ask: `${quoted(goal.title)}: remove the step ${quoted(step.title)}`, done: `Removed the step ${quoted(step.title)}` });
          }
        }
        return offer(lines, ops, notes);
      },
    }),

    betaZodTool({
      name: "propose_study",
      description:
        "Proposes changes to flashcards: adding cards you wrote to a deck they have, editing a card's question, answer or wrong answers, removing cards, renaming a deck or setting its course or test, or removing a deck. To make a whole new deck, use propose_flashcards. Ids come from get_decks and get_cards. They confirm first.",
      inputSchema: z.object({
        add_cards: z
          .array(z.object({ deck_id: z.string(), cards: z.array(DraftCard).min(1).max(40) }))
          .max(3)
          .optional()
          .describe("Cards added to the end of a deck: a short question, a short answer and three plausible wrong answers each"),
        edit_cards: z
          .array(
            z.object({
              card_id: z.string(),
              front: z.string().min(1).max(500).optional(),
              back: z.string().min(1).max(1000).optional(),
              wrong_answers: z.array(z.string().max(1000)).max(3).optional(),
            }),
          )
          .max(30)
          .optional(),
        remove_cards: z.array(z.string()).max(60).optional().describe("Card ids"),
        change_decks: z
          .array(
            z.object({
              deck_id: z.string(),
              title: z.string().min(1).max(80).optional(),
              course: z.string().max(80).nullable().optional().describe("One of their course names or codes, or null for none"),
              test_id: z.string().nullable().optional().describe("The test or quiz it is for, from get_homework, or null for none"),
            }),
          )
          .max(10)
          .optional(),
        remove_decks: z.array(z.string()).max(10).optional().describe("Deck ids"),
      }),
      eager_input_streaming: true,
      run: async ({ add_cards = [], edit_cards = [], remove_cards = [], change_decks = [], remove_decks = [] }) => {
        const lines: Line[] = [];
        const ops: Op[] = [];
        const notes: string[] = [];
        for (const a of add_cards) {
          const deck = byDeck.get(a.deck_id);
          if (!deck) return fail("No deck has that id. Call get_decks for the ids.");
          ops.push({ op: "add-cards", deck_id: a.deck_id, cards: a.cards });
          lines.push({ ask: `Add ${plural(a.cards.length, "card")} to ${quoted(deck.title)}, starting “${a.cards[0].front.slice(0, 80)}”`, done: `Added ${plural(a.cards.length, "card")} to ${quoted(deck.title)}` });
        }
        for (const e of edit_cards) {
          const found = byCard.get(e.card_id);
          if (!found) return fail("No card has that id. Call get_cards for the ids.");
          const parts = [e.front ? `question “${e.front}”` : null, e.back ? `answer “${e.back}”` : null, e.wrong_answers ? `wrong answers ${e.wrong_answers.map((w) => `“${w}”`).join(", ")}` : null].filter(Boolean);
          if (parts.length === 0) continue;
          ops.push({ op: "change-card", id: e.card_id, ...(e.front ? { front: e.front } : {}), ...(e.back ? { back: e.back } : {}), ...(e.wrong_answers ? { distractors: e.wrong_answers } : {}) });
          lines.push({ ask: `In ${quoted(found.deck.title)}, change “${found.card.front.slice(0, 80)}”: ${parts.join(", ")}`, done: `Changed a card in ${quoted(found.deck.title)}` });
        }
        const removedByDeck = new Map<string, string[]>();
        for (const id of remove_cards) {
          const found = byCard.get(id);
          if (!found) return fail("No card has that id. Call get_cards for the ids.");
          ops.push({ op: "remove-card", id });
          removedByDeck.set(found.deck.id, [...(removedByDeck.get(found.deck.id) ?? []), found.card.front]);
        }
        for (const [deckId, fronts] of removedByDeck) {
          const title = byDeck.get(deckId)?.title ?? "the deck";
          lines.push({ ask: `Remove ${plural(fronts.length, "card")} from ${quoted(title)}: ${fronts.map((f) => `“${f.slice(0, 60)}”`).join(", ")}`, done: `Removed ${plural(fronts.length, "card")} from ${quoted(title)}` });
        }
        for (const c of change_decks) {
          const deck = byDeck.get(c.deck_id);
          if (!deck) return fail("No deck has that id. Call get_decks for the ids.");
          const op: Extract<Op, { op: "change-deck" }> = { op: "change-deck", id: c.deck_id };
          const parts: string[] = [];
          if (c.title && c.title.trim() !== deck.title) {
            op.title = c.title.trim();
            parts.push(`rename it ${quoted(op.title)}`);
          }
          if (c.course !== undefined) {
            if (c.course === null) {
              op.course_id = null;
              parts.push("no course");
            } else {
              const id = courseIdFor(c.course);
              if (id) {
                op.course_id = id;
                parts.push(`course ${c.course}`);
              } else notes.push(`No course matched "${c.course}", so the deck's course was left as it is.`);
            }
          }
          if (c.test_id !== undefined) {
            if (c.test_id === null) {
              op.assignment_id = null;
              parts.push("not for a test");
            } else {
              const test = byAssignment.get(c.test_id);
              if (!test) return fail("No assignment has that test id. Call get_homework for the ids.");
              op.assignment_id = c.test_id;
              parts.push(`for ${quoted(test.title)}`);
            }
          }
          if (parts.length === 0) continue;
          ops.push(op);
          lines.push({ ask: `Deck ${quoted(deck.title)}: ${parts.join(", ")}`, done: `Changed the deck ${quoted(deck.title)}` });
        }
        for (const id of remove_decks) {
          const deck = byDeck.get(id);
          if (!deck) return fail("No deck has that id. Call get_decks for the ids.");
          ops.push({ op: "remove-deck", id });
          lines.push({ ask: `Remove the deck ${quoted(deck.title)} and its ${plural(deck.cards, "card")}`, done: `Removed the deck ${quoted(deck.title)}` });
        }
        return offer(lines, ops, notes);
      },
    }),

    betaZodTool({
      name: "propose_focus_timer",
      description: "Proposes starting a focus timer (it shows on every screen and says when time is up), for some homework, a deck or anything, or stopping the timer that is running. They confirm first.",
      inputSchema: z.object({
        action: z.enum(["start", "stop"]),
        minutes: z.number().int().min(5).max(120).optional().describe("For start: 25 by default; 15, 25 and 50 are the usual lengths"),
        label: z.string().max(80).nullable().optional().describe("What it is for, like \"Lab report\""),
        assignment_id: z.string().nullable().optional().describe("The homework it is for, from get_homework"),
        deck_id: z.string().nullable().optional().describe("The deck it is for, from get_decks"),
      }),
      eager_input_streaming: true,
      run: async ({ action, minutes = 25, label, assignment_id, deck_id }) => {
        const running = (snapshot.focus ?? []).find((f) => f.running);
        if (action === "stop") {
          if (!running) return fail("No timer is running.");
          const what = running.kind === "break" ? "break" : "focus timer";
          return offer([{ ask: `Stop the ${running.minutes}-minute ${what}${running.label ? ` for ${quoted(running.label)}` : ""}`, done: `Stopped the ${what}` }], [{ op: "stop-focus" }]);
        }
        const homework = assignment_id ? byAssignment.get(assignment_id) : undefined;
        const deck = deck_id ? byDeck.get(deck_id) : undefined;
        const what = label?.trim() || homework?.title || deck?.title || null;
        const notes = running ? [`The ${running.minutes}-minute ${running.kind === "break" ? "break" : "timer"} running now would stop.`] : [];
        return offer(
          [{ ask: `Start a ${minutes}-minute focus timer${what ? ` for ${quoted(what)}` : ""}`, done: `Started a ${minutes}-minute focus timer` }],
          [{ op: "start-focus", minutes, label: what ? what.slice(0, 80) : null, assignment_id: homework?.id ?? null, deck_id: deck?.id ?? null }],
          notes,
        );
      },
    }),

    betaZodTool({
      name: "propose_sleep",
      description: "Proposes logging a night's sleep, changing a night already logged, or removing one. A night is named by the date it began, so last night is yesterday's date. They confirm first.",
      inputSchema: z.object({
        log: z
          .array(
            z.object({
              night: DATE.describe("The date the night began: last night is yesterday's date"),
              bed_at: TIME,
              wake_at: TIME,
              quality: z.number().int().min(1).max(5).nullable().optional().describe("How it was: 1 poor, 2 fair, 3 OK, 4 good, 5 great"),
            }),
          )
          .max(14)
          .optional(),
        remove: z.array(DATE).max(14).optional().describe("Nights to remove, by the date each began"),
      }),
      eager_input_streaming: true,
      run: async ({ log = [], remove = [] }) => {
        const lines: Line[] = [];
        const ops: Op[] = [];
        const notes: string[] = [];
        const logged = new Set((snapshot.sleep ?? []).map((n) => n.night));
        for (const n of log) {
          if (n.night > ctx.today) return fail(`A night cannot begin after today (${n.night}).`);
          const minutes = minutesAsleep(n.bed_at, n.wake_at);
          const problem = sleepProblem(minutes);
          if (problem || minutes === null) return fail(`${problem ?? "Those times could not be read."} (${n.night}: ${n.bed_at} to ${n.wake_at})`);
          const quality = n.quality ?? null;
          ops.push({ op: "log-sleep", night: n.night, bed_at: n.bed_at, wake_at: n.wake_at, quality });
          const verb = logged.has(n.night) ? ["Change", "Changed"] : ["Log", "Logged"];
          const how = `${clockWords(n.bed_at)} to ${clockWords(n.wake_at)}, ${formatSleep(minutes)}${quality ? `, ${QUALITY_LABEL[quality]}` : ""}`;
          lines.push({ ask: `${verb[0]} ${nightWords(n.night)}: ${how}`, done: `${verb[1]} ${nightWords(n.night)}` });
        }
        for (const night of remove) {
          if (!logged.has(night)) {
            notes.push(`Nothing is logged for ${nightWords(night)}.`);
            continue;
          }
          ops.push({ op: "remove-sleep", night });
          lines.push({ ask: `Remove ${nightWords(night)}`, done: `Removed ${nightWords(night)}` });
        }
        return offer(lines, ops, notes);
      },
    }),

    betaZodTool({
      name: "propose_workouts",
      description:
        "Proposes logging a finished workout with its sets, starting one going now (from a routine or empty, to fill in on the Workouts screen), deleting a workout, or saving, changing or removing a routine. Weights are in the student's unit. Ids come from get_workouts. They confirm first.",
      inputSchema: z.object({
        log: z
          .array(
            z.object({
              name: z.string().max(80).nullable().optional().describe("Like \"Push day\""),
              date: DATE.optional().describe("The day it was done; default today"),
              start: TIME.optional().describe("When it started; default: just finished, if today"),
              minutes: z.number().int().min(1).max(600).nullable().describe("How long it lasted; null starts one going now"),
              routine_id: z.string().nullable().optional().describe("A routine to take the exercises from"),
              notes: z.string().max(500).nullable().optional(),
              sets: z
                .array(z.object({ exercise: z.string().min(1).max(80), reps: z.number().int().min(0).max(1000).nullable(), weight: z.number().min(0).max(2000).nullable().describe("In the student's weight unit; null for none") }))
                .max(80)
                .optional()
                .describe("Every set, in order: an exercise done for 3 sets appears 3 times"),
            }),
          )
          .max(5)
          .optional(),
        remove: z.array(z.string()).max(10).optional().describe("Workout ids"),
        save_routines: z
          .array(
            z.object({
              routine_id: z.string().nullable().describe("A routine's id to change it; null for a new one"),
              name: z.string().min(1).max(80),
              exercises: z
                .array(z.object({ exercise: z.string().min(1).max(80), sets: z.number().int().min(1).max(10), reps: z.number().int().min(1).max(100).nullable(), weight: z.number().min(0).max(2000).nullable() }))
                .min(1)
                .max(20),
            }),
          )
          .max(5)
          .optional(),
        remove_routines: z.array(z.string()).max(10).optional().describe("Routine ids"),
      }),
      eager_input_streaming: true,
      run: async ({ log = [], remove = [], save_routines = [], remove_routines = [] }) => {
        const lines: Line[] = [];
        const ops: Op[] = [];
        let going = (snapshot.workouts ?? []).some((w) => w.going);
        for (const w of log) {
          const routine = w.routine_id ? byRoutine.get(w.routine_id) : undefined;
          if (w.routine_id && !routine) return fail("No routine has that id. Call get_workouts for the ids.");
          const name = w.name?.trim() || routine?.name || null;
          const sets = (w.sets ?? []).map((s) => ({ exercise: s.exercise.trim(), reps: s.reps, weight_kg: s.weight === null ? null : kgFrom(s.weight, unit) }));
          if (w.minutes === null) {
            if (going) return fail("A workout is already going. It has to be finished on the Workouts screen first.");
            going = true;
            ops.push({ op: "log-workout", name, day: ctx.today, start: ctx.time, minutes: null, notes: w.notes?.trim() || null, routine_id: routine?.id ?? null, sets });
            lines.push({ ask: `Start a workout now${name ? `, ${quoted(name)}` : ""}${routine ? `, with the exercises from ${quoted(routine.name)}` : ""}`, done: "Started a workout" });
            continue;
          }
          const day = w.date ?? ctx.today;
          let start = w.start;
          if (!start) {
            if (day !== ctx.today) return fail("Say when that workout started.");
            const [h, m] = ctx.time.split(":").map(Number);
            const begun = Math.max(0, h * 60 + m - w.minutes);
            start = `${String(Math.floor(begun / 60)).padStart(2, "0")}:${String(begun % 60).padStart(2, "0")}`;
          }
          if (day > ctx.today || (day === ctx.today && start > ctx.time)) return fail("That workout would start in the future.");
          ops.push({ op: "log-workout", name, day, start, minutes: w.minutes, notes: w.notes?.trim() || null, routine_id: routine?.id ?? null, sets });
          const shown = (w.sets ?? []).length ? `: ${setsWords(w.sets ?? [], unit)}` : routine ? `, with the exercises from ${quoted(routine.name)}` : "";
          lines.push({
            ask: `Log ${name ? quoted(name) : "a workout"} ${dayWords(day, ctx.today)} at ${clockWords(start)}, ${w.minutes} min${shown}`,
            done: `Logged ${name ? quoted(name) : "the workout"}`,
          });
        }
        for (const id of remove) {
          const w = byWorkout.get(id);
          if (!w) return fail("No workout has that id. Call get_workouts for the ids.");
          ops.push({ op: "remove-workout", id });
          lines.push({ ask: `Delete the workout ${quoted(w.name)} from ${dayWords(w.on, ctx.today)}`, done: `Deleted the workout ${quoted(w.name)}` });
        }
        for (const r of save_routines) {
          const old = r.routine_id ? byRoutine.get(r.routine_id) : undefined;
          if (r.routine_id && !old) return fail("No routine has that id. Call get_workouts for the ids.");
          const exercises = r.exercises.map((e) => ({ exercise: e.exercise.trim(), sets: e.sets, reps: e.reps, weight_kg: e.weight === null ? null : kgFrom(e.weight, unit) }));
          ops.push({ op: "save-routine", id: old?.id ?? null, name: r.name.trim(), exercises });
          const list = r.exercises.map((e) => `${e.exercise} ${e.sets} × ${e.reps ?? "?"}${e.weight !== null ? ` at ${e.weight} ${unit}` : ""}`).join(", ");
          lines.push(old ? { ask: `Change the routine ${quoted(old.name)}: ${list}`, done: `Changed the routine ${quoted(r.name.trim())}` } : { ask: `Save the routine ${quoted(r.name.trim())}: ${list}`, done: `Saved the routine ${quoted(r.name.trim())}` });
        }
        for (const id of remove_routines) {
          const r = byRoutine.get(id);
          if (!r) return fail("No routine has that id. Call get_workouts for the ids.");
          ops.push({ op: "remove-routine", id });
          lines.push({ ask: `Remove the routine ${quoted(r.name)} (workouts done from it stay)`, done: `Removed the routine ${quoted(r.name)}` });
        }
        return offer(lines, ops);
      },
    }),

    betaZodTool({
      name: "propose_settings",
      description: "Proposes changing the name the app calls the student, their school, or whether weights are shown in pounds or kilograms. They confirm first.",
      inputSchema: z.object({
        name: z.string().min(1).max(80).nullable().optional().describe("What the app calls them"),
        school: z.string().min(1).max(120).nullable().optional(),
        weight_unit: z.enum(["lb", "kg"]).optional(),
      }),
      eager_input_streaming: true,
      run: async ({ name, school, weight_unit }) => {
        const lines: Line[] = [];
        const op: Extract<Op, { op: "change-profile" }> = { op: "change-profile" };
        if (name !== undefined && (name?.trim() || null) !== (snapshot.profile?.name ?? null)) {
          op.name = name?.trim() || null;
          lines.push(op.name ? { ask: `Call you ${quoted(op.name)}`, done: `The app now calls you ${quoted(op.name)}` } : { ask: "Stop using a name", done: "The app no longer uses a name" });
        }
        if (school !== undefined && (school?.trim() || null) !== (snapshot.profile?.school ?? null)) {
          op.school = school?.trim() || null;
          lines.push(op.school ? { ask: `Set your school to ${quoted(op.school)}`, done: `Your school is now ${quoted(op.school)}` } : { ask: "Clear your school", done: "Cleared your school" });
        }
        if (weight_unit && weight_unit !== unit) {
          op.weight_unit = weight_unit;
          const words = weight_unit === "kg" ? "kilograms" : "pounds";
          lines.push({ ask: `Show weights in ${words}`, done: `Weights now show in ${words}` });
        }
        return offer(lines, lines.length ? [op] : [], lines.length ? [] : ["That is how it is set already."]);
      },
    }),
  ];
}
