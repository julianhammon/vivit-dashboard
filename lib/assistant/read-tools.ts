import "server-only";

import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { DATE, type AssistantContext, type SnapAssignment, type Snapshot, type StreamEvent } from "@/lib/assistant/protocol";
import { addDays, dueWords, groupHomework } from "@/lib/assistant/words";
import { QUALITY_LABEL, formatSleep } from "@/lib/domain/sleep";

// The assistant's read tools: everything on the student's device, looked up
// in the snapshot their browser sent with the question. Each answers one kind
// of question and returns only that, so what reaches the model stays small:
// recent history by default, any range when asked.

type Emit = (event: StreamEvent) => void;

const json = (value: unknown) => JSON.stringify(value);
const fail = (message: string) => json({ error: message });
const pct = (n: number | null | undefined) => (n === null || n === undefined ? null : `${Math.round(n * 100)}%`);

/** A from/to pair of dates, defaulting to the last `days` days up to `today`. */
function range(today: string, days: number, from?: string, to?: string): { from: string; to: string } {
  const end = to ?? today;
  return { from: from ?? addDays(end, -(days - 1)), to: end };
}

const Range = {
  from: DATE.optional().describe("First date to include"),
  to: DATE.optional().describe("Last date to include; default today"),
};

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
    ...(a.status === "done" ? { finished_on: a.completed_on ?? null } : {}),
  };
}

export function readTools(snapshot: Snapshot, ctx: AssistantContext, emit: Emit) {
  const status = (text: string) => emit({ type: "status", text });
  const unit = snapshot.profile?.weight_unit ?? "lb";
  const byId = new Map(snapshot.assignments.map((a) => [a.id, a]));
  const deckTitle = new Map(snapshot.decks.map((d) => [d.id, d.title]));
  const focus = snapshot.focus ?? [];
  const sleep = snapshot.sleep ?? [];
  const workouts = snapshot.workouts ?? [];

  return [
    betaZodTool({
      name: "get_overview",
      description:
        "A first look at everything on the student's device: their name, courses (with ids), today at a glance (homework overdue and due today, the next test, habits due and done, flashcards due, a focus timer running, last night's sleep, workouts this past week, level and XP), and how many of each kind of record they have. Start here for broad questions like how they are doing.",
      inputSchema: z.object({}),
      eager_input_streaming: true,
      run: async () => {
        status("Looking over everything");
        const g = groupHomework(snapshot.assignments, ctx);
        const tests = [...g.due_today, ...g.next_7_days, ...g.later].filter((a) => a.kind === "test" || a.kind === "quiz");
        const lastNight = sleep.find((n) => n.night === addDays(ctx.today, -1));
        const running = focus.find((f) => f.running);
        const weekAgo = addDays(ctx.today, -6);
        return json({
          student: { name: snapshot.profile?.name ?? null, school: snapshot.profile?.school ?? null, weight_unit: unit, using_vivit_since: snapshot.profile?.set_up_on ?? null },
          courses: snapshot.courses.map((c) => ({ id: c.id ?? null, name: c.name, code: c.code })),
          today: {
            homework_overdue: g.overdue.map((a) => a.title),
            homework_due_today: g.due_today.map((a) => a.title),
            next_test: tests[0] ? { id: tests[0].id, title: tests[0].title, course: tests[0].course, due: dueWords(tests[0].due_date, tests[0].due_time) } : null,
            habits_due: snapshot.habits.filter((h) => h.due_today).map((h) => ({ name: h.name, done: h.done_today, streak: h.streak })),
            flashcards_due: snapshot.decks.reduce((n, d) => n + d.due, 0),
            focus_timer: running ? { kind: running.kind, minutes: running.minutes, started: running.start, focused_so_far: running.focused, label: running.label } : null,
            last_night: lastNight ? { asleep: formatSleep(lastNight.minutes), bed: lastNight.bed_at, woke: lastNight.wake_at, quality: lastNight.quality ? QUALITY_LABEL[lastNight.quality] : null } : null,
            workouts_last_7_days: workouts.filter((w) => w.on >= weekAgo && !w.going).length,
            workout_going: workouts.find((w) => w.going)?.name ?? null,
            level: snapshot.xp?.level ?? null,
            xp_this_week: snapshot.xp?.this_week_xp ?? null,
          },
          how_much: {
            homework_open: snapshot.assignments.filter((a) => a.status !== "done").length,
            homework_finished: snapshot.assignments.filter((a) => a.status === "done").length,
            habits: snapshot.habits.length,
            goals_going: snapshot.goals.filter((goal) => !goal.reached_on).length,
            goals_reached: snapshot.goals.filter((goal) => goal.reached_on).length,
            decks: snapshot.decks.length,
            flashcards: snapshot.decks.reduce((n, d) => n + d.cards, 0),
            quizzes_taken: snapshot.decks.reduce((n, d) => n + (d.quizzes?.length ?? 0), 0),
            focus_sessions: focus.filter((f) => f.kind === "focus").length,
            nights_logged: sleep.length,
            workouts: workouts.length,
            routines: snapshot.routines?.length ?? 0,
          },
        });
      },
    }),

    betaZodTool({
      name: "get_homework",
      description:
        "The student's homework, tests, quizzes, projects and reading, grouped as overdue, due today, next 7 days, later and no date, each with its id, course, due time, estimate and notes. Can also list finished work, from any date back, and search. Also their courses.",
      inputSchema: z.object({
        include_done: z.boolean().optional().describe("Also list finished work"),
        done_since: DATE.optional().describe("With include_done: finished on or after this date; default 30 days ago. Use an early date for all of it"),
        search: z.string().max(80).optional().describe("Only items whose title, course or notes contain this"),
      }),
      eager_input_streaming: true,
      run: async ({ include_done, done_since, search }) => {
        status("Looking at your homework");
        const needle = search?.trim().toLowerCase();
        const items = needle
          ? snapshot.assignments.filter((a) => [a.title, a.course, a.notes].some((t) => t?.toLowerCase().includes(needle)))
          : snapshot.assignments;
        const g = groupHomework(items, ctx);
        const since = done_since ?? addDays(ctx.today, -30);
        const done = g.done_recently.filter((a) => !a.completed_on || a.completed_on >= since).sort((a, b) => (b.completed_on ?? "").localeCompare(a.completed_on ?? ""));
        return json({
          overdue: g.overdue.map(brief),
          due_today: g.due_today.map(brief),
          next_7_days: g.next_7_days.map(brief),
          later: g.later.map(brief),
          no_date: g.no_date.map(brief),
          finished: include_done ? done.slice(0, 200).map(brief) : undefined,
          finished_in_all: snapshot.assignments.filter((a) => a.status === "done").length,
          courses: snapshot.courses.map((c) => `${c.name} (${c.code})`),
        });
      },
    }),

    betaZodTool({
      name: "get_habits",
      description:
        "The student's habits: which days each is due, whether it is due and done today, the streak, its strength (how firmly it is held), when it started, and its history: every day it was done in the period asked for, with how many of the due days that was.",
      inputSchema: z.object({
        days: z.number().int().min(1).max(366).optional().describe("How many days of history, ending today; default 30"),
      }),
      eager_input_streaming: true,
      run: async ({ days = 30 }) => {
        status("Looking at your habits");
        const from = addDays(ctx.today, -(days - 1));
        return json({
          period: { from, to: ctx.today },
          habits: snapshot.habits.map((h) => {
            const done = (h.done_on ?? []).filter((d) => d >= from && d <= ctx.today);
            let due: number | null = null;
            if (h.mask !== undefined) {
              due = 0;
              const start = h.started_on && h.started_on > from ? h.started_on : from;
              for (let d = start; d <= ctx.today; d = addDays(d, 1)) {
                const weekday = new Date(`${d}T12:00:00Z`).getUTCDay();
                if (h.mask & (1 << weekday)) due += 1;
              }
            }
            const byMonth: Record<string, number> = {};
            for (const d of done) byMonth[d.slice(0, 7)] = (byMonth[d.slice(0, 7)] ?? 0) + 1;
            return {
              id: h.id ?? null,
              name: h.name,
              days: h.days,
              due_today: h.due_today,
              done_today: h.done_today,
              streak: h.streak,
              strength: pct(h.strength),
              started_on: h.started_on ?? null,
              done_in_period: done.length,
              due_days_in_period: due,
              ...(days <= 92 ? { done_on: done } : { done_by_month: byMonth }),
            };
          }),
        });
      },
    }),

    betaZodTool({
      name: "get_goals",
      description:
        "The student's long-term goals, going and reached: what each measures (a number, money saved, steps, or a lift from their workouts), start, target and current value, progress, deadline and pace, note, every step with the day it was done, and each update to its value over time.",
      inputSchema: z.object({
        include_reached: z.boolean().optional().describe("Also goals already reached; default true"),
      }),
      eager_input_streaming: true,
      run: async ({ include_reached = true }) => {
        status("Looking at your goals");
        const goals = include_reached ? snapshot.goals : snapshot.goals.filter((g) => !g.reached_on);
        return json({
          weight_unit: unit,
          goals: goals.map((g) => ({ ...g, history: g.history?.slice(-60), updates_in_all: g.history?.length })),
        });
      },
    }),

    betaZodTool({
      name: "get_decks",
      description:
        "The student's flashcard decks, with ids, course, card counts, how many are due for review, how well each is known (average chance of recall), the test each is for, and quiz scores. For the cards themselves use get_cards.",
      inputSchema: z.object({}),
      eager_input_streaming: true,
      run: async () => {
        status("Looking at your flashcards");
        return json({
          decks: snapshot.decks.map((d) => {
            const quizzes = d.quizzes ?? [];
            const last = quizzes.at(-1);
            const best = quizzes.reduce<(typeof quizzes)[number] | null>((top, q) => (!top || q.correct / Math.max(1, q.total) > top.correct / Math.max(1, top.total) ? q : top), null);
            return {
              id: d.id,
              title: d.title,
              course: d.course ?? null,
              cards: d.cards,
              due: d.due,
              known: pct(d.known),
              test: d.assignment_id ? (byId.get(d.assignment_id)?.title ?? null) : null,
              test_id: d.assignment_id,
              made_on: d.made_on ?? null,
              quizzes_taken: quizzes.length,
              last_quiz: last ? { on: last.on, score: `${last.correct} of ${last.total}` } : null,
              best_quiz: best ? { on: best.on, score: `${best.correct} of ${best.total}` } : null,
            };
          }),
        });
      },
    }),

    betaZodTool({
      name: "get_cards",
      description: "The cards in one deck: each card's id, question, answer, where it is in spaced repetition (new, learning, review, relearning), when it is due back, and how often it was answered and forgotten.",
      inputSchema: z.object({
        deck_id: z.string(),
        due_only: z.boolean().optional().describe("Only cards due for review now"),
        offset: z.number().int().min(0).optional(),
        limit: z.number().int().min(1).max(200).optional().describe("Default 60"),
      }),
      eager_input_streaming: true,
      run: async ({ deck_id, due_only, offset = 0, limit = 60 }) => {
        const deck = snapshot.decks.find((d) => d.id === deck_id);
        if (!deck) return fail("No deck has that id. Call get_decks for the ids.");
        if (!deck.card_list) return fail("The cards were not sent with this question. Ask the student to reload the app.");
        status(`Looking at ${deck.title}`);
        const list = due_only ? deck.card_list.filter((c) => c.state === "new" || c.due_on <= ctx.today) : deck.card_list;
        return json({ deck: deck.title, cards_in_all: list.length, offset, cards: list.slice(offset, offset + limit) });
      },
    }),

    betaZodTool({
      name: "get_study_history",
      description:
        "What the student studied, day by day: flashcards reviewed (and how well they knew them), minutes of focus, and quizzes, plus each focus session (with what it was for, and any running now) and each quiz score. Default the last 30 days.",
      inputSchema: z.object(Range),
      eager_input_streaming: true,
      run: async ({ from: f, to: t }) => {
        status("Looking at your studying");
        const { from, to } = range(ctx.today, 30, f, t);
        const inRange = (d: string) => d >= from && d <= to;
        const days = new Map<string, { on: string; cards_reviewed: number; again: number; hard: number; good: number; easy: number; focus_minutes: number; quizzes: number }>();
        const dayRow = (on: string) => {
          let row = days.get(on);
          if (!row) days.set(on, (row = { on, cards_reviewed: 0, again: 0, hard: 0, good: 0, easy: 0, focus_minutes: 0, quizzes: 0 }));
          return row;
        };
        for (const r of (snapshot.reviews ?? []).filter((r) => inRange(r.on))) {
          const row = dayRow(r.on);
          row.again += r.again;
          row.hard += r.hard;
          row.good += r.good;
          row.easy += r.easy;
          row.cards_reviewed += r.again + r.hard + r.good + r.easy;
        }
        const sessions = focus.filter((s) => inRange(s.on));
        for (const s of sessions) if (s.kind === "focus") dayRow(s.on).focus_minutes += s.focused;
        const quizzes = snapshot.decks.flatMap((d) => (d.quizzes ?? []).filter((q) => inRange(q.on)).map((q) => ({ on: q.on, deck: d.title, score: `${q.correct} of ${q.total}` })));
        for (const q of quizzes) dayRow(q.on).quizzes += 1;
        return json({
          period: { from, to },
          by_day: [...days.values()].sort((a, b) => a.on.localeCompare(b.on)),
          focus_sessions: sessions
            .slice(0, 150)
            .map((s) => ({ on: s.on, start: s.start, kind: s.kind, minutes: s.minutes, focused: s.focused, running: s.running, stopped_early: s.stopped_early, for: s.label ?? (s.assignment_id ? (byId.get(s.assignment_id)?.title ?? null) : s.deck_id ? (deckTitle.get(s.deck_id) ?? null) : null) })),
          quizzes: quizzes.sort((a, b) => a.on.localeCompare(b.on)),
        });
      },
    }),

    betaZodTool({
      name: "get_sleep",
      description: "The student's sleep, night by night (a night is named by the date it began): bedtime, wake-up time, hours asleep and how it was, with the average and the shortest and longest nights. Default the last 30 nights.",
      inputSchema: z.object(Range),
      eager_input_streaming: true,
      run: async ({ from: f, to: t }) => {
        status("Looking at your sleep");
        const { from, to } = range(addDays(ctx.today, -1), 30, f, t);
        const nights = sleep.filter((n) => n.night >= from && n.night <= to).sort((a, b) => a.night.localeCompare(b.night));
        if (nights.length === 0) return json({ period: { from, to }, nights: [], note: "No nights logged in this period." });
        const average = Math.round(nights.reduce((s, n) => s + n.minutes, 0) / nights.length);
        const shortest = nights.reduce((a, b) => (b.minutes < a.minutes ? b : a));
        const longest = nights.reduce((a, b) => (b.minutes > a.minutes ? b : a));
        return json({
          period: { from, to },
          nights_logged: nights.length,
          average: formatSleep(average),
          shortest: { night: shortest.night, asleep: formatSleep(shortest.minutes) },
          longest: { night: longest.night, asleep: formatSleep(longest.minutes) },
          nights: nights.map((n) => ({ night: n.night, bed: n.bed_at, woke: n.wake_at, asleep: formatSleep(n.minutes), quality: n.quality ? QUALITY_LABEL[n.quality] : null })),
        });
      },
    }),

    betaZodTool({
      name: "get_workouts",
      description:
        "The student's workouts, newest first, with every set (exercise, reps, weight in their unit), how long each lasted and any still going; their saved routines with ids; and their best for every exercise. Default the last 60 days; can be narrowed to one exercise.",
      inputSchema: z.object({
        ...Range,
        exercise: z.string().max(80).optional().describe("Only this exercise, like \"Bench press\""),
      }),
      eager_input_streaming: true,
      run: async ({ from: f, to: t, exercise }) => {
        status("Looking at your workouts");
        const { from, to } = range(ctx.today, 60, f, t);
        const wanted = exercise?.trim().toLowerCase();
        const matches = (name: string) => !wanted || name.toLowerCase().includes(wanted);
        const list = workouts
          .filter((w) => (w.on >= from && w.on <= to) || w.going)
          .map((w) => ({ ...w, sets: w.sets.filter((s) => matches(s.exercise)) }))
          .filter((w) => !wanted || w.sets.length > 0);
        return json({
          weight_unit: unit,
          period: { from, to },
          workouts: list.slice(0, 80),
          workouts_in_all: workouts.length,
          routines: snapshot.routines ?? [],
          bests: (snapshot.bests ?? []).filter((b) => matches(b.exercise)),
        });
      },
    }),

    betaZodTool({
      name: "get_campus_xp",
      description:
        "The student's Campus XP, worked out on their device from the work they put in, never from grades: level, XP to the next level, XP today and this week and each of the last 8 weeks, where it came from, the day streak, this week's three challenges, every badge (how it is earned, progress, and the day it was earned) and everything earned so far.",
      inputSchema: z.object({}),
      eager_input_streaming: true,
      run: async () => {
        status("Looking at your Campus XP");
        return json(snapshot.xp ?? { unavailable: "Campus XP was not sent with this question. Ask the student to reload the app." });
      },
    }),

    betaZodTool({
      name: "search_my_stuff",
      description:
        "Searches everything on the student's device for some words: homework titles and notes, courses, habits, goals and their steps and notes, deck titles, flashcard questions and answers, workouts, exercises and routines, and what focus sessions were for. Returns each match with its kind, id and where the words appear.",
      inputSchema: z.object({ text: z.string().min(2).max(80) }),
      eager_input_streaming: true,
      run: async ({ text }) => {
        status("Searching your things");
        const needle = text.trim().toLowerCase();
        const hits: { kind: string; id: string | null; title: string; match: string }[] = [];
        const look = (kind: string, id: string | null | undefined, title: string, fields: (string | null | undefined)[]) => {
          for (const field of fields) {
            const at = field?.toLowerCase().indexOf(needle) ?? -1;
            if (field && at >= 0) {
              hits.push({ kind, id: id ?? null, title, match: field.slice(Math.max(0, at - 60), at + needle.length + 100) });
              return;
            }
          }
        };
        for (const a of snapshot.assignments) look(a.status === "done" ? "finished assignment" : "assignment", a.id, a.title, [a.title, a.course, a.notes]);
        for (const c of snapshot.courses) look("course", c.id, c.name, [c.name, c.code]);
        for (const h of snapshot.habits) look("habit", h.id, h.name, [h.name]);
        for (const g of snapshot.goals) look("goal", g.id, g.title, [g.title, g.note, g.exercise, ...(g.steps ?? []).map((s) => s.title)]);
        for (const d of snapshot.decks) {
          look("deck", d.id, d.title, [d.title, d.course]);
          for (const c of d.card_list ?? []) look(`card in ${d.title}`, c.id, c.front, [c.front, c.back]);
        }
        for (const w of workouts) look("workout", w.id, `${w.name}, ${w.on}`, [w.name, w.notes, ...w.sets.map((s) => s.exercise)]);
        for (const r of snapshot.routines ?? []) look("routine", r.id, r.name, [r.name, ...r.exercises.map((e) => e.exercise)]);
        for (const s of focus) look("focus session", s.id, `${s.on} ${s.start}`, [s.label]);
        return json({ matches: hits.slice(0, 40), matches_in_all: hits.length });
      },
    }),
  ];
}
