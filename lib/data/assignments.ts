"use client";

import { toast } from "sonner";
import { db, now, saver, useLive } from "@/lib/data/db";
import type { Assignment, AssignmentDraft } from "@/lib/data/types";

// Homework, saved on this device. Every change shows at once; finishing or
// removing something says so, with a way back.

/** Every assignment not removed, by due date then time; ones with no date last. */
export function useAssignments() {
  return useLive(async () => {
    const rows = await db.assignments.filter((a) => !a.deleted_at).toArray();
    return rows.sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99"));
  });
}

type Patch = Partial<Omit<Assignment, "id" | "created_at" | "updated_at">>;

export function useCreateAssignment() {
  return saver(async (draft: AssignmentDraft & { id: string }) => {
    const stamp = now();
    await db.assignments.add({
      ...draft,
      status: "todo",
      completed_at: null,
      url: null,
      source: "local",
      external_id: null,
      read_only: false,
      created_at: stamp,
      updated_at: stamp,
      deleted_at: null,
    });
  }, "Could not save the assignment");
}

export function useUpdateAssignment() {
  return saver(async ({ id, patch }: { id: string; patch: Patch }) => {
    await db.assignments.update(id, { ...patch, updated_at: now() });
  }, "Could not save the change");
}

/** Marks done or not done. Finishing something says so, with a way back, since it leaves the list. */
export function useToggleDone() {
  const update = useUpdateAssignment();
  return (item: Assignment) => {
    const done = item.status !== "done";
    update.mutate({
      id: item.id,
      patch: done ? { status: "done", completed_at: now() } : { status: "todo", completed_at: null },
    });
    if (done) {
      toast(`Done: ${item.title}`, {
        action: {
          label: "Undo",
          onClick: () => update.mutate({ id: item.id, patch: { status: item.status, completed_at: item.completed_at } }),
        },
      });
    }
  };
}

/** Removes an assignment, with a few seconds to undo. */
export function useRemoveAssignment() {
  const update = useUpdateAssignment();
  return (item: Assignment) => {
    update.mutate({ id: item.id, patch: { deleted_at: now() } });
    toast(`Removed “${item.title}”`, {
      action: { label: "Undo", onClick: () => update.mutate({ id: item.id, patch: { deleted_at: null } }) },
    });
  };
}
