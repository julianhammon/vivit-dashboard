"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Card } from "@/components/common/card";
import { useHabitProgress } from "@/components/habits/habit-progress";
import { useToggleCheck } from "@/lib/data/habits";
import { toISODate } from "@/lib/domain/local-date";
import { cn } from "@/lib/utils";

/** The habits due today, with any streak about to break listed first. */
export function HabitsCard({ today }: { today: Date }) {
  const { progress, dueToday, doneToday, isPending } = useHabitProgress(today);
  const toggle = useToggleCheck();
  const key = toISODate(today);
  if (isPending) return null;

  const ordered = [...dueToday].sort(
    (a, b) => Number(a.streak.doneToday) - Number(b.streak.doneToday) || Number(b.streak.atRisk) - Number(a.streak.atRisk) || b.streak.count - a.streak.count,
  );

  return (
    <Card
      title="Habits"
      aside={
        dueToday.length > 0 ? (
          <span className="ml-auto text-[11.5px] text-ink-3 tabular">
            {doneToday} of {dueToday.length}
          </span>
        ) : (
          <Link href="/habits" className="ml-auto text-[11.5px] text-ink-3 hover:text-ink">
            Open
          </Link>
        )
      }
    >
      {progress.length === 0 ? (
        <p className="px-3.5 py-3 text-[13px] text-ink-3 pointer-coarse:text-[14px]">
          <Link href="/habits" className="text-ink-2 underline-offset-2 hover:text-ink hover:underline">
            Track a habit
          </Link>{" "}
          and tick it off here each day.
        </p>
      ) : dueToday.length === 0 ? (
        <p className="px-3.5 py-3 text-[13px] text-ink-3 pointer-coarse:text-[14px]">Nothing due today.</p>
      ) : (
        <ul className="py-1">
          {ordered.map(({ habit, streak }) => (
            <li key={habit.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={streak.doneToday}
                onClick={() => toggle.mutate({ habitId: habit.id, date: key, done: !streak.doneToday })}
                className="flex w-full items-center gap-3 px-3.5 py-1.5 text-left outline-none hover:bg-hover focus-visible:bg-hover pointer-coarse:py-2.5"
              >
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]",
                    streak.doneToday ? "border-gold bg-gold text-black" : streak.atRisk ? "border-gold-line" : "border-line-strong",
                  )}
                >
                  {streak.doneToday && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className={cn("min-w-0 flex-1 truncate text-[13.5px] pointer-coarse:text-[15px]", streak.doneToday ? "text-ink-3" : "text-ink")}>
                  {habit.name}
                </span>
                <span className={cn("shrink-0 text-[11.5px] tabular", streak.atRisk ? "text-gold" : "text-ink-3")}>
                  {streak.count > 0 ? `${streak.count} ${streak.count === 1 ? "day" : "days"}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
