"use client";

import { toast } from "sonner";
import type { HabitProgress } from "@/components/habits/habit-progress";
import { CheckCircle } from "@/components/homework/assignment-row";
import { useToggleCheck } from "@/lib/data/habits";
import { describeDays } from "@/lib/domain/habits";
import { useUI } from "@/lib/ui-store";

/**
 * A habit under Life in Needs attention: due today, not done yet, with a
 * streak that breaks if today is missed. Tick it with the circle; tap the
 * rest to change the habit. Ticking says so, with a way back, since it
 * leaves the list.
 */
export function LifeRow({ item, date }: { item: HabitProgress; date: string }) {
  const toggle = useToggleCheck();
  const openHabit = useUI((s) => s.openHabit);
  const { habit, streak } = item;

  function tick() {
    toggle.mutate({ habitId: habit.id, date, done: true });
    toast(`Done: ${habit.name}`, {
      description: `${streak.count + 1}-day streak`,
      action: { label: "Undo", onClick: () => toggle.mutate({ habitId: habit.id, date, done: false }) },
    });
  }

  return (
    <li className="flex items-center gap-3 px-3.5 py-[7px] pointer-coarse:py-2.5">
      <CheckCircle checked={false} label={habit.name} onToggle={tick} />
      <button
        type="button"
        onClick={() => openHabit(habit.id)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] pointer-coarse:text-[15px]">{habit.name}</span>
          <span className="mt-0.5 block truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">Habit · {describeDays(habit.days)}</span>
        </span>
        <span className="shrink-0 text-[12px] font-medium whitespace-nowrap text-gold tabular pointer-coarse:text-[13px]">{streak.count}-day streak</span>
      </button>
    </li>
  );
}
