"use client";

import type { AssignmentChanges, Proposal } from "@/lib/assistant/protocol";
import { applyRecords, undoRecords, type RowUndo } from "@/lib/assistant/records";
import { db, newRecord, now } from "@/lib/data/db";
import type { Assignment } from "@/lib/data/types";
import { newMemory } from "@/lib/domain/memory";

// What happens when the student presses Confirm on something the assistant
// proposed: the change is made on this device, and a way to take it back is
// kept with it, so the chat can offer Undo. Nothing here runs without that press.

/** How to take back a confirmed change. Plain data, so it survives in the saved conversation. */
export type Undo =
  | { kind: "remove-assignments"; ids: string[] }
  | { kind: "restore-assignments"; items: { id: string; patch: Partial<Assignment> }[] }
  | { kind: "remove-deck"; id: string }
  /** Any other card: each row it made or changed, to put back. */
  | { kind: "rows"; rows: RowUndo[] };

export type Applied = { label: string; undo: Undo };

const quote = (title: string) => `“${title.length > 60 ? `${title.slice(0, 57)}…` : title}”`;

/** A course id from a course name or code, ignoring case; null when none matches. */
async function courseId(name: string | null | undefined): Promise<string | null> {
  if (!name) return null;
  const key = name.trim().toLowerCase();
  const found = await db.courses.filter((c) => !c.deleted_at && (c.name.toLowerCase() === key || c.code.toLowerCase() === key)).first();
  return found?.id ?? null;
}

const withSeconds = (time: string | null | undefined) => (time ? `${time.slice(0, 5)}:00` : null);

/** "Steps:\n1. Outline the argument (20 min)\n2. …", added under any notes already there. */
export function stepsNote(existing: string | null, steps: { text: string; minutes: number | null }[]): string {
  const list = steps.map((s, i) => `${i + 1}. ${s.text}${s.minutes ? ` (${s.minutes} min)` : ""}`).join("\n");
  return `${existing?.trim() ? `${existing.trim()}\n\n` : ""}Steps:\n${list}`;
}

async function changePatch(current: Assignment, changes: AssignmentChanges): Promise<Partial<Assignment>> {
  const patch: Partial<Assignment> = {};
  if (changes.title !== undefined) patch.title = changes.title.trim();
  if (changes.kind !== undefined) patch.kind = changes.kind;
  if (changes.estimate_min !== undefined) patch.estimate_min = changes.estimate_min;
  if (changes.notes !== undefined) patch.notes = changes.notes?.trim() || null;
  if (changes.course !== undefined) patch.course_id = await courseId(changes.course);
  if (changes.due_date !== undefined) {
    patch.due_date = changes.due_date;
    if (changes.due_date === null) patch.due_time = null;
  }
  if (changes.due_time !== undefined && (patch.due_date ?? current.due_date)) patch.due_time = withSeconds(changes.due_time);
  return patch;
}

/** The fields `patch` touches, as they are on `current`, to put back on undo. */
function before(current: Assignment, patch: Partial<Assignment>): Partial<Assignment> {
  const out: Partial<Assignment> = {};
  for (const key of Object.keys(patch) as (keyof Assignment)[]) (out as Record<string, unknown>)[key] = current[key];
  return out;
}

export async function applyProposal(p: Proposal): Promise<Applied> {
  const stamp = now();
  switch (p.kind) {
    case "add-assignments": {
      const rows: Assignment[] = [];
      for (const item of p.items) {
        rows.push({
          id: crypto.randomUUID(),
          course_id: await courseId(item.course),
          title: item.title.trim(),
          notes: item.notes?.trim() || null,
          kind: item.kind,
          due_date: item.due_date,
          due_time: item.due_date ? withSeconds(item.due_time) : null,
          estimate_min: item.estimate_min,
          status: "todo",
          completed_at: null,
          url: null,
          ...newRecord(stamp),
        });
      }
      await db.assignments.bulkAdd(rows);
      return { label: rows.length === 1 ? `Added ${quote(rows[0].title)}` : `Added ${rows.length} items`, undo: { kind: "remove-assignments", ids: rows.map((r) => r.id) } };
    }
    case "change-assignment": {
      const current = await db.assignments.get(p.assignment_id);
      if (!current || current.deleted_at) throw new Error("That assignment is not here any more.");
      const patch = await changePatch(current, p.changes);
      await db.assignments.update(current.id, { ...patch, updated_at: stamp });
      return { label: `Changed ${quote(current.title)}`, undo: { kind: "restore-assignments", items: [{ id: current.id, patch: before(current, patch) }] } };
    }
    case "finish-assignments": {
      const items: { id: string; patch: Partial<Assignment> }[] = [];
      for (const { id } of p.items) {
        const current = await db.assignments.get(id);
        if (!current || current.deleted_at || current.status === "done") continue;
        items.push({ id, patch: { status: current.status, completed_at: current.completed_at } });
        await db.assignments.update(id, { status: "done", completed_at: stamp, updated_at: stamp });
      }
      if (items.length === 0) throw new Error("Those are already done.");
      return { label: items.length === 1 ? `Marked ${quote(p.items.find((i) => i.id === items[0].id)?.title ?? "it")} done` : `Marked ${items.length} done`, undo: { kind: "restore-assignments", items } };
    }
    case "save-steps": {
      const current = await db.assignments.get(p.assignment_id);
      if (!current || current.deleted_at) throw new Error("That assignment is not here any more.");
      const patch: Partial<Assignment> = { notes: stepsNote(current.notes, p.steps) };
      // With no estimate of its own, the steps' total becomes one.
      const total = p.steps.reduce((sum, s) => sum + (s.minutes ?? 0), 0);
      if (current.estimate_min === null && total > 0) patch.estimate_min = Math.min(total, 1440);
      await db.assignments.update(current.id, { ...patch, updated_at: stamp });
      return { label: `Saved ${p.steps.length} steps to ${quote(current.title)}`, undo: { kind: "restore-assignments", items: [{ id: current.id, patch: before(current, patch) }] } };
    }
    case "add-deck": {
      const id = crypto.randomUUID();
      const course_id = await courseId(p.course);
      await db.transaction("rw", db.decks, db.cards, async () => {
        const position = await db.decks.count();
        await db.decks.add({ id, title: p.title.trim(), course_id, assignment_id: p.assignment_id, position, ...newRecord(stamp) });
        await db.cards.bulkAdd(
          p.cards.map((c, i) => ({
            id: crypto.randomUUID(),
            deck_id: id,
            front: c.front,
            back: c.back,
            distractors: c.distractors.slice(0, 3),
            position: i,
            ...newMemory(stamp),
            ...newRecord(stamp),
          })),
        );
      });
      return { label: `Saved ${p.cards.length} flashcards as ${quote(p.title)}`, undo: { kind: "remove-deck", id } };
    }
    case "records":
      return { label: p.done, undo: { kind: "rows", rows: await applyRecords(p.ops) } };
  }
}

export async function runUndo(undo: Undo): Promise<void> {
  const stamp = now();
  switch (undo.kind) {
    case "remove-assignments":
      await db.assignments.bulkUpdate(undo.ids.map((key) => ({ key, changes: { deleted_at: stamp, updated_at: stamp } })));
      return;
    case "restore-assignments":
      await db.assignments.bulkUpdate(undo.items.map((i) => ({ key: i.id, changes: { ...i.patch, updated_at: stamp } })));
      return;
    case "remove-deck":
      await db.decks.update(undo.id, { deleted_at: stamp, updated_at: stamp });
      return;
    case "rows":
      await undoRecords(undo.rows);
      return;
  }
}
