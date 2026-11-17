"use client";

import { Card } from "@/components/common/card";
import type { Assignment, Course } from "@/lib/data/types";
import { formatShortDate } from "@/lib/dates";
import { countdownText, testCountdowns } from "@/lib/domain/calendar";
import { formatTimeOfDay, fromISODate } from "@/lib/domain/local-date";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

/** Every test and quiz coming up, with the days left to each. */
export function TestCountdowns({ items, courseById, now }: { items: Assignment[]; courseById: Map<string, Course>; now: Date }) {
  const openEditor = useUI((s) => s.openEditor);
  const list = testCountdowns(items, now);

  return (
    <Card title="Tests" aside={<span className="ml-auto text-[11.5px] text-ink-3">{list.length ? "Countdown" : ""}</span>}>
      {list.length === 0 ? (
        <p className="px-3.5 py-3 text-[13px] leading-snug text-ink-3 pointer-coarse:text-[14px]">
          No tests or quizzes in the next two months. Set an assignment&apos;s type to Test or Quiz and it counts down here.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {list.map(({ item, days }) => {
            const course = item.course_id ? courseById.get(item.course_id) : undefined;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => openEditor({ id: item.id })}
                  aria-label={`${item.title}, ${countdownText(days).toLowerCase()}`}
                  className="flex w-full items-center gap-3.5 px-3.5 py-2.5 text-left outline-none hover:bg-hover focus-visible:bg-hover"
                >
                  <span className="w-[54px] shrink-0 border-r border-line pr-3 text-center">
                    {days > 1 ? (
                      <>
                        <b className="block font-display text-[26px] leading-none font-semibold text-gold tabular">{days}</b>
                        <span className="label-caps text-[8.5px] text-ink-3">days</span>
                      </>
                    ) : (
                      <b className={cn("block text-[12.5px] leading-tight font-semibold", days < 0 ? "text-ink-3" : "text-gold")}>{countdownText(days)}</b>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] text-ink pointer-coarse:text-[15px]">{item.title}</span>
                    <span className="block truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
                      {[course?.name, item.kind === "quiz" ? "Quiz" : "Test", formatShortDate(fromISODate(item.due_date as string)), item.due_time ? formatTimeOfDay(item.due_time) : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
