"use client";

import { useSyncExternalStore } from "react";
import { FocusPill } from "@/components/shell/focus-pill";
import { useAssignments } from "@/lib/data/assignments";
import { formatClock, weekdayAbbr } from "@/lib/dates";
import { isOpen } from "@/lib/domain/attention";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

function subscribeOnline(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

/** Small facts along the bottom edge. Tablet and up. */
export function StatusBar() {
  const now = useNow();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const assignments = useAssignments();
  const open = (assignments.data ?? []).filter(isOpen).length;

  // Everything is kept on this device, so a change is saved the moment it is made, online or not.
  const state = online ? "Saved on this device" : "Offline, saved on this device";

  return (
    <footer className="area-status flex-col border-t border-line bg-ribbon">
      <div className="flex h-[26px] w-full items-center gap-[18px] px-3.5 text-[11.5px] text-ink-3">
        <span className="flex items-center gap-1.5" aria-live="polite">
          <span className={cn("size-1.5 rounded-full", online ? "bg-gold" : "bg-ink-4")} />
          {state}
        </span>
        <span className="flex-1" />
        <FocusPill />
        {assignments.data && (
          <span>
            <b className="font-medium text-ink-2 tabular">{open}</b> open
          </span>
        )}
        <span className="min-w-[78px] text-right tabular">{now ? `${weekdayAbbr(now)} ${formatClock(now)}` : ""}</span>
      </div>
    </footer>
  );
}
