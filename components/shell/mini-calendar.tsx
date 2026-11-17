"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAssignments } from "@/lib/data/assignments";
import { formatMonthYear, monthGrid } from "@/lib/dates";
import { isOpen } from "@/lib/domain/attention";
import { toISODate } from "@/lib/domain/local-date";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** The month at a glance. A dot marks a day with something due; tapping a day adds something due then. */
export function MiniCalendar({ onPick }: { onPick?: () => void }) {
  const now = useNow();
  const assignments = useAssignments();
  const openEditor = useUI((s) => s.openEditor);
  const [offset, setOffset] = useState(0);

  const base = now ? new Date(now.getFullYear(), now.getMonth() + offset, 1) : null;
  const cells = base ? monthGrid(base.getFullYear(), base.getMonth()) : [];
  const today = now ? toISODate(now) : "";

  const due = new Set((assignments.data ?? []).filter((a) => isOpen(a) && a.due_date).map((a) => a.due_date as string));

  const arrow =
    "grid size-7 place-items-center rounded-sm text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60";

  return (
    <div className="border-t border-line px-4 pt-3 pb-3.5">
      <div className="mb-2 flex items-center justify-between pl-1">
        <span className="font-display text-[16px] leading-none font-medium">{base ? formatMonthYear(base) : " "}</span>
        <span className="flex">
          <button type="button" className={arrow} aria-label="Previous month" onClick={() => setOffset((n) => n - 1)}>
            <ChevronLeft className="size-[15px]" strokeWidth={1.7} />
          </button>
          <button type="button" className={arrow} aria-label="Next month" onClick={() => setOffset((n) => n + 1)}>
            <ChevronRight className="size-[15px]" strokeWidth={1.7} />
          </button>
        </span>
      </div>

      <div className="grid min-h-[157px] grid-cols-7 content-start gap-y-px text-center text-[11.5px] tabular">
        {WEEKDAYS.map((day, i) => (
          <div key={i} className="pb-1 text-[9.5px] font-semibold tracking-[0.08em] text-ink-4">
            {day}
          </div>
        ))}
        {cells.map((day, i) => {
          if (day === null || !base) return <div key={i} />;
          const iso = toISODate(new Date(base.getFullYear(), base.getMonth(), day));
          const isToday = iso === today;
          const isPast = iso < today;
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                onPick?.();
                openEditor({ date: iso });
              }}
              aria-label={`Add something due ${iso}`}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "relative grid h-[27px] place-items-center rounded-sm outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-gold/60",
                isPast ? "text-ink-4" : "text-ink-2",
              )}
            >
              {isToday ? (
                <span className="grid size-[22px] place-items-center rounded-full bg-gold font-semibold text-black">{day}</span>
              ) : (
                day
              )}
              {due.has(iso) && !isToday && (
                <span className={cn("absolute bottom-0 left-1/2 size-[3px] -translate-x-1/2 rounded-full", isPast ? "bg-ink-4" : "bg-gold")} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
