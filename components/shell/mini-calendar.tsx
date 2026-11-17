"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatMonthYear, monthGrid, startOfDay } from "@/lib/dates";
import { ITEMS } from "@/lib/sample";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** The month at a glance. It becomes the date picker once assignments can be added. */
export function MiniCalendar() {
  const now = useNow();
  const [offset, setOffset] = useState(0);

  const base = now ? new Date(now.getFullYear(), now.getMonth() + offset, 1) : null;
  const cells = base ? monthGrid(base.getFullYear(), base.getMonth()) : [];
  const isThisMonth = offset === 0;
  const todayDate = now ? now.getDate() : -1;

  const due = new Set<number>();
  if (now && base) {
    const today = startOfDay(now);
    for (const item of ITEMS) {
      const d = addDays(today, item.dueInDays);
      if (d.getFullYear() === base.getFullYear() && d.getMonth() === base.getMonth()) due.add(d.getDate());
    }
  }

  const arrow =
    "grid size-7 place-items-center rounded-sm text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60";

  return (
    <div className="border-t border-line px-4 pt-3 pb-3.5">
      <div className="mb-2 flex items-center justify-between pl-1">
        <span className="font-display text-[16px] leading-none font-medium">
          {base ? formatMonthYear(base) : " "}
        </span>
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
          if (day === null) return <div key={i} />;
          const isToday = isThisMonth && day === todayDate;
          const isPast = offset < 0 || (isThisMonth && day < todayDate);
          return (
            <div
              key={i}
              className={cn("relative grid h-[27px] place-items-center", isPast ? "text-ink-4" : "text-ink-2")}
              aria-current={isToday ? "date" : undefined}
            >
              {isToday ? (
                <span className="grid size-[22px] place-items-center rounded-full bg-gold font-semibold text-black">
                  {day}
                </span>
              ) : (
                day
              )}
              {due.has(day) && !isToday && (
                <span
                  className={cn(
                    "absolute bottom-0 left-1/2 size-[3px] -translate-x-1/2 rounded-full",
                    isPast ? "bg-ink-4" : "bg-gold",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
