"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/data/db";
import { useProfile } from "@/lib/data/profile";

/**
 * Sends a device that has never been set up to first-time setup. It checks
 * the database itself before sending anyone away: Next keeps recently visited
 * pages alive in the background, and one woken up again can still hold what
 * it read before setup finished.
 */
export function SetupGate() {
  const router = useRouter();
  const profile = useProfile();

  useEffect(() => {
    if (!profile.data || profile.data.onboarded_at) return;
    let current = true;
    void db.profile.get("me").then((fresh) => {
      if (current && !fresh?.onboarded_at) router.replace("/setup");
    });
    return () => {
      current = false;
    };
  }, [profile.data, router]);

  return null;
}
