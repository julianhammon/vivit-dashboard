"use client";

import { db, now, saver, useLive } from "@/lib/data/db";
import type { Profile } from "@/lib/data/types";

export type ProfilePatch = Partial<Pick<Profile, "display_name" | "school" | "timezone" | "onboarded_at" | "weight_unit">>;

const BLANK = (): Profile => ({ id: "me", display_name: null, school: null, timezone: null, onboarded_at: null, created_at: now(), updated_at: now() });

/** The student on this device. A device that was never set up has a blank one. */
export function useProfile() {
  return useLive(async () => (await db.profile.get("me")) ?? BLANK());
}

export function useUpdateProfile() {
  return saver(async (patch: ProfilePatch): Promise<Profile> => {
    const next = { ...((await db.profile.get("me")) ?? BLANK()), ...patch, updated_at: now() };
    await db.profile.put(next);
    return next;
  }, "Could not save your details");
}
