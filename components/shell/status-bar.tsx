"use client";

import { Clock, Flame } from "lucide-react";
import { formatClock, weekdayAbbr } from "@/lib/dates";
import { STATS } from "@/lib/sample";
import { useNow } from "@/lib/use-now";

/** Small facts along the bottom edge. Tablet and up. */
export function StatusBar() {
  const now = useNow();

  return (
    <footer className="area-status flex-col border-t border-line bg-ribbon">
      <div className="flex h-[26px] w-full items-center gap-[18px] px-3.5 text-[11.5px] text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-gold" />
          Sample data
        </span>
        <span className="flex-1" />
        <span className="flex items-center gap-1.5">
          <Flame className="size-3" strokeWidth={2} />
          <b className="font-medium text-ink-2">{STATS.streakDays}</b> day streak
        </span>
        <span className="hidden lg:inline">
          Level <b className="font-medium text-ink-2">{STATS.level}</b> · <b className="font-medium text-ink-2">{STATS.xp}</b> XP
        </span>
        <span className="flex items-center gap-1.5">
          <Clock className="size-3" strokeWidth={2} />
          Focus <b className="font-medium text-ink-2 tabular">25:00</b>
        </span>
        <span className="min-w-[78px] text-right tabular">{now ? `${weekdayAbbr(now)} ${formatClock(now)}` : ""}</span>
      </div>
    </footer>
  );
}
