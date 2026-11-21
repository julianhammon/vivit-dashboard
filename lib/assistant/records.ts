"use client";

import type { Op } from "@/lib/assistant/protocol";
import { db, newRecord, now } from "@/lib/data/db";
import { wholeSecond } from "@/lib/data/study";
import type { Goal, Profile } from "@/lib/data/types";
import { isRunning } from "@/lib/domain/focus";
import { fromISODate } from "@/lib/domain/local-date";
import { newMemory } from "@/lib/domain/memory";
import { minutesAsleep } from "@/lib/domain/sleep";

// What happens on this device when the student confirms one of the
// assistant's cards for anything beyond homework and new decks: every change
// on the card is made together, in one transaction, or none is. Each keeps
// what it replaced, so Undo can put it all back. The rules match the screens'
// own (a habit ticked once a day, one sleep log a night, a goal's value kept
// as an entry for its chart, one focus timer and one workout going at a time).

export const TABLES = [
  "profile",
  "courses",
  "assignments",
  "habits",
  "habit_checks",
  "goals",
  "goal_steps",
  "goal_entries",
  "decks",
  "cards",
  "focus_sessions",
  "sleep_logs",
  "workouts",
  "workout_sets",
  "routines",
] as const;
export type TableName = (typeof TABLES)[number];
type Key = string | [string, string];
type Row = Record<string, unknown>;

/** How to take back one row's change: remove a row the card made, or put back the fields it changed. Plain data, kept with the chat. */
export type RowUndo = { table: TableName; key: Key; made?: true; fields?: Row };

const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

class Changes {
  readonly undo: RowUndo[] = [];
  constructor(readonly stamp: string) {}

  /** A row that is there and not removed, or an error the card can show. */
  async live<T extends Row>(table: TableName, key: Key, what: string): Promise<T> {
    const row = (await db.table(table).get(key)) as T | undefined;
    if (!row || row.deleted_at) throw new Error(`${what} is not here any more.`);
    return row;
  }

  async make(table: TableName, row: Row, key: Key = row.id as string): Promise<void> {
    await db.table(table).add(row);
    this.undo.push({ table, key, made: true });
  }

  /** Changes some fields of a row, keeping what they were. Changing nothing keeps nothing. */
  async change(table: TableName, key: Key, patch: Row): Promise<void> {
    const current = (await db.table(table).get(key)) as Row | undefined;
    if (!current) throw new Error("Something on the card is not here any more.");
    const fields: Row = {};
    let differs = false;
    for (const [k, v] of Object.entries(patch)) {
      fields[k] = current[k] ?? null;
      if (!same(current[k], v)) differs = true;
    }
    if (!differs) return;
    await db.table(table).update(key, { ...patch, updated_at: this.stamp });
    this.undo.push({ table, key, fields });
  }

  async remove(table: TableName, key: Key): Promise<void> {
    await this.change(table, key, { deleted_at: this.stamp });
  }
}

/** The next position after every row of a table, removed ones too, so order is kept. */
async function nextPosition(table: "courses" | "habits" | "routines" | "decks"): Promise<number> {
  const rows = (await db.table(table).toArray()) as { position: number }[];
  return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
}

async function apply(op: Op, c: Changes): Promise<void> {
  const stamp = c.stamp;
  switch (op.op) {
    case "reopen-assignment":
      await c.live("assignments", op.id, "That assignment");
      return c.change("assignments", op.id, { status: "todo", completed_at: null });
    case "remove-assignment":
      await c.live("assignments", op.id, "That assignment");
      return c.remove("assignments", op.id);

    case "add-course":
      return c.make("courses", { id: crypto.randomUUID(), name: op.name.trim(), code: op.code.trim().toUpperCase(), position: await nextPosition("courses"), ...newRecord(stamp) });
    case "change-course":
      await c.live("courses", op.id, "That course");
      return c.change("courses", op.id, { ...(op.name ? { name: op.name.trim() } : {}), ...(op.code ? { code: op.code.trim().toUpperCase() } : {}) });
    case "remove-course":
      await c.live("courses", op.id, "That course");
      return c.remove("courses", op.id);

    case "add-habit":
      return c.make("habits", { id: crypto.randomUUID(), name: op.name.trim(), days: op.days, position: await nextPosition("habits"), ...newRecord(stamp) });
    case "change-habit":
      await c.live("habits", op.id, "That habit");
      return c.change("habits", op.id, { ...(op.name ? { name: op.name.trim() } : {}), ...(op.days ? { days: op.days } : {}) });
    case "remove-habit":
      await c.live("habits", op.id, "That habit");
      return c.remove("habits", op.id);
    case "tick-habit": {
      await c.live("habits", op.habit_id, "That habit");
      const key: Key = [op.habit_id, op.date];
      const check = (await db.habit_checks.get(key)) as Row | undefined;
      if (op.done) {
        if (!check) return c.make("habit_checks", { habit_id: op.habit_id, checked_on: op.date, ...newRecord(stamp) }, key);
        return c.change("habit_checks", key, { deleted_at: null });
      }
      if (check && !check.deleted_at) return c.remove("habit_checks", key);
      return;
    }

    case "add-goal": {
      const id = crypto.randomUUID();
      await c.make("goals", { id, ...op.goal, achieved_at: null, ...newRecord(stamp) });
      if (op.goal.current_value !== null) await c.make("goal_entries", { id: crypto.randomUUID(), goal_id: id, value: op.goal.current_value, at: stamp, ...newRecord(stamp) });
      for (const [i, title] of op.steps.entries()) await c.make("goal_steps", { id: crypto.randomUUID(), goal_id: id, title, position: i, done_at: null, ...newRecord(stamp) });
      return;
    }
    case "change-goal": {
      const goal = await c.live<Goal & Row>("goals", op.id, "That goal");
      const patch: Row = {};
      if (op.title !== undefined) patch.title = op.title;
      if (op.target_value !== undefined) patch.target_value = op.target_value;
      if (op.deadline !== undefined) patch.deadline = op.deadline;
      if (op.note !== undefined) patch.note = op.note;
      const before = goal.current_value === null ? null : Number(goal.current_value);
      const next = op.add !== undefined ? Math.round(((before ?? 0) + op.add) * 100) / 100 : op.current_value;
      if (next !== undefined && next !== before) {
        patch.current_value = next;
        // As on the goals screen: a goal set before values were kept gets its old value first, for its chart.
        const kept = await db.goal_entries.where("goal_id").equals(goal.id).count();
        if (kept === 0 && before !== null) await c.make("goal_entries", { id: crypto.randomUUID(), goal_id: goal.id, value: before, at: goal.updated_at, ...newRecord(stamp) });
        await c.make("goal_entries", { id: crypto.randomUUID(), goal_id: goal.id, value: next, at: stamp, ...newRecord(stamp) });
      }
      if (op.reached !== undefined) patch.achieved_at = op.reached ? (goal.achieved_at ?? stamp) : null;
      // A new target may mean it is not reached any more; the goals screen works it out again.
      else if (op.target_value !== undefined && goal.achieved_at) patch.achieved_at = null;
      return c.change("goals", goal.id, patch);
    }
    case "remove-goal":
      await c.live("goals", op.id, "That goal");
      return c.remove("goals", op.id);
    case "add-steps": {
      await c.live("goals", op.goal_id, "That goal");
      const existing = await db.goal_steps.where("goal_id").equals(op.goal_id).toArray();
      const from = existing.reduce((max, s) => Math.max(max, s.position + 1), 0);
      for (const [i, title] of op.titles.entries()) await c.make("goal_steps", { id: crypto.randomUUID(), goal_id: op.goal_id, title, position: from + i, done_at: null, ...newRecord(stamp) });
      return;
    }
    case "tick-step": {
      const step = await c.live<Row & { goal_id: string }>("goal_steps", op.id, "That step");
      await c.change("goal_steps", op.id, { done_at: op.done ? stamp : null });
      // Unticking a step of a reached goal means it is not reached any more, as on the goals screen.
      if (!op.done) {
        const goal = (await db.goals.get(step.goal_id)) as Goal | undefined;
        if (goal?.achieved_at) await c.change("goals", goal.id, { achieved_at: null });
      }
      return;
    }
    case "remove-step":
      await c.live("goal_steps", op.id, "That step");
      return c.remove("goal_steps", op.id);

    case "add-cards": {
      await c.live("decks", op.deck_id, "That deck");
      const from = await db.cards.where("deck_id").equals(op.deck_id).count();
      for (const [i, card] of op.cards.entries()) {
        await c.make("cards", { id: crypto.randomUUID(), deck_id: op.deck_id, front: card.front, back: card.back, distractors: card.distractors.slice(0, 3), position: from + i, ...newMemory(stamp), ...newRecord(stamp) });
      }
      return;
    }
    case "change-card":
      await c.live("cards", op.id, "That card");
      return c.change("cards", op.id, { ...(op.front ? { front: op.front } : {}), ...(op.back ? { back: op.back } : {}), ...(op.distractors ? { distractors: op.distractors.slice(0, 3) } : {}) });
    case "remove-card":
      await c.live("cards", op.id, "That card");
      return c.remove("cards", op.id);
    case "change-deck":
      await c.live("decks", op.id, "That deck");
      return c.change("decks", op.id, {
        ...(op.title ? { title: op.title.trim() } : {}),
        ...(op.course_id !== undefined ? { course_id: op.course_id } : {}),
        ...(op.assignment_id !== undefined ? { assignment_id: op.assignment_id } : {}),
      });
    case "remove-deck":
      await c.live("decks", op.id, "That deck");
      return c.remove("decks", op.id);

    case "start-focus": {
      // As the timer itself does: one at a time, starting on a whole second.
      const at = new Date();
      const started = wholeSecond(at);
      const running = await db.focus_sessions.filter((s) => !s.deleted_at && isRunning(s, at)).toArray();
      for (const s of running) await c.change("focus_sessions", s.id, { stopped_at: started });
      return c.make("focus_sessions", { id: crypto.randomUUID(), kind: "focus", minutes: op.minutes, label: op.label, assignment_id: op.assignment_id, deck_id: op.deck_id, started_at: started, stopped_at: null, ...newRecord(stamp) });
    }
    case "stop-focus": {
      const at = new Date();
      const running = await db.focus_sessions.filter((s) => !s.deleted_at && isRunning(s, at)).toArray();
      if (running.length === 0) throw new Error("No timer is running now.");
      for (const s of running) await c.change("focus_sessions", s.id, { stopped_at: wholeSecond(at) });
      return;
    }

    case "log-sleep": {
      const minutes = minutesAsleep(op.bed_at, op.wake_at);
      if (minutes === null) throw new Error("Those sleep times could not be read.");
      const draft = { night: op.night, bed_at: op.bed_at, wake_at: op.wake_at, minutes, quality: op.quality };
      // One log a night: a night logged before, even one removed, is changed rather than added twice.
      const existing = await db.sleep_logs.where("night").equals(op.night).first();
      if (existing) return c.change("sleep_logs", existing.id, { ...draft, deleted_at: null });
      return c.make("sleep_logs", { id: crypto.randomUUID(), ...draft, ...newRecord(stamp) });
    }
    case "remove-sleep": {
      const existing = await db.sleep_logs.where("night").equals(op.night).first();
      if (!existing || existing.deleted_at) throw new Error("That night is not logged any more.");
      return c.remove("sleep_logs", existing.id);
    }

    case "log-workout": {
      const going = op.minutes === null;
      let started: Date;
      if (going) {
        if (await db.workouts.filter((w) => !w.deleted_at && !w.ended_at).first()) throw new Error("A workout is already going. Finish it first.");
        started = new Date();
      } else {
        const [h, m] = op.start.split(":").map(Number);
        started = fromISODate(op.day);
        started.setHours(h, m, 0, 0);
      }
      const id = crypto.randomUUID();
      const routine = op.routine_id ? await db.routines.get(op.routine_id) : undefined;
      await c.make("workouts", {
        id,
        name: op.name,
        started_at: started.toISOString(),
        ended_at: op.minutes === null ? null : new Date(started.getTime() + op.minutes * 60_000).toISOString(),
        notes: op.notes,
        routine_id: routine && !routine.deleted_at ? routine.id : null,
        ...newRecord(stamp),
      });
      // With no sets given, a routine's exercises, as when a workout is started from it.
      const sets =
        op.sets.length || !routine || routine.deleted_at
          ? op.sets
          : routine.exercises.flatMap((e) => Array.from({ length: Math.max(1, Math.min(10, e.sets)) }, () => ({ exercise: e.exercise, reps: e.reps, weight_kg: e.weight_kg })));
      const position = new Map<string, number>();
      const number = new Map<string, number>();
      for (const s of sets) {
        const name = s.exercise.trim();
        const key = name.toLowerCase();
        if (!position.has(key)) position.set(key, position.size);
        number.set(key, (number.get(key) ?? 0) + 1);
        await c.make("workout_sets", {
          id: crypto.randomUUID(),
          workout_id: id,
          exercise: name,
          exercise_position: position.get(key),
          set_number: number.get(key),
          reps: s.reps,
          weight_kg: s.weight_kg,
          duration_s: null,
          distance_m: null,
          done: !going,
          ...newRecord(stamp),
        });
      }
      return;
    }
    case "remove-workout":
      await c.live("workouts", op.id, "That workout");
      return c.remove("workouts", op.id);
    case "save-routine": {
      if (op.id) {
        const existing = (await db.routines.get(op.id)) as Row | undefined;
        if (!existing) throw new Error("That routine is not here any more.");
        return c.change("routines", op.id, { name: op.name.trim(), exercises: op.exercises, deleted_at: null });
      }
      return c.make("routines", { id: crypto.randomUUID(), name: op.name.trim(), exercises: op.exercises, position: await nextPosition("routines"), ...newRecord(stamp) });
    }
    case "remove-routine":
      await c.live("routines", op.id, "That routine");
      return c.remove("routines", op.id);

    case "change-profile": {
      const patch: Row = {};
      if (op.name !== undefined) patch.display_name = op.name;
      if (op.school !== undefined) patch.school = op.school;
      if (op.weight_unit !== undefined) patch.weight_unit = op.weight_unit;
      if (await db.profile.get("me")) return c.change("profile", "me", patch);
      const blank: Profile = { id: "me", display_name: null, school: null, timezone: null, onboarded_at: null, created_at: stamp, updated_at: stamp };
      return c.make("profile", { ...blank, ...patch }, "me");
    }
  }
}

/** Makes every change on a confirmed card, all or none, and returns how to take them back. */
export async function applyRecords(ops: Op[]): Promise<RowUndo[]> {
  const changes = new Changes(now());
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const op of ops) await apply(op, changes);
  });
  if (changes.undo.length === 0) throw new Error("That is already how things are.");
  return changes.undo;
}

/** Takes a confirmed card back: rows it made are removed, and changed fields go back to what they were. */
export async function undoRecords(rows: RowUndo[]): Promise<void> {
  const stamp = now();
  const tables = [...new Set(rows.map((r) => r.table))].map((t) => db.table(t));
  await db.transaction("rw", tables, async () => {
    for (const r of [...rows].reverse()) {
      const table = db.table(r.table);
      if (r.made) {
        if (r.table === "profile") await table.delete(r.key);
        else await table.update(r.key, { deleted_at: stamp, updated_at: stamp });
      } else {
        await table.update(r.key, { ...r.fields, updated_at: stamp });
      }
    }
  });
}
