"use client";

import { toast } from "sonner";
import { db, newRecord, now, saver, useLive } from "@/lib/data/db";
import type { SleepLog } from "@/lib/data/types";

// Sleep, one log a night, saved on this device.

/** Nights logged and not removed, oldest first. */
export function useSleepLogs() {
  return useLive(async () => {
    const rows = await db.sleep_logs.filter((l) => !l.deleted_at).toArray();
    return rows.sort((a, b) => a.night.localeCompare(b.night));
  });
}

export type SleepDraft = Pick<SleepLog, "night" | "bed_at" | "wake_at" | "minutes" | "quality">;

/** Logs a night. A night logged before, even one removed, is changed rather than added twice. */
export function useLogSleep() {
  return saver(async (draft: SleepDraft) => {
    const existing = await db.sleep_logs.where("night").equals(draft.night).first();
    if (existing) {
      await db.sleep_logs.update(existing.id, { ...draft, deleted_at: null, updated_at: now() });
      return;
    }
    await db.sleep_logs.add({ id: crypto.randomUUID(), ...draft, ...newRecord() });
  }, "Could not save the night");
}

/** Removes a night, with a few seconds to undo. */
export function useRemoveSleep() {
  const save = saver(async ({ log, deleted_at }: { log: SleepLog; deleted_at: string | null }) => {
    await db.sleep_logs.update(log.id, { deleted_at, updated_at: now() });
  }, "Could not remove the night");
  return (log: SleepLog) => {
    save.mutate({ log, deleted_at: now() });
    toast("Night removed", { action: { label: "Undo", onClick: () => save.mutate({ log, deleted_at: null }) } });
  };
}
