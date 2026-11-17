"use client";

import { Check, Plus } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { AddFab } from "@/components/common/add-fab";
import { Card, Skeleton } from "@/components/common/card";
import { ViewFrame } from "@/components/common/view-frame";
import { GoalsSection } from "@/components/goals/goals-section";
import { useHabitProgress, type HabitProgress } from "@/components/habits/habit-progress";
import { useAddHabit, useToggleCheck } from "@/lib/data/habits";
import { formatLongDate, formatShortDate, startOfDay } from "@/lib/dates";
import { describeDays, isDue, recentDays } from "@/lib/domain/habits";
import { toISODate } from "@/lib/domain/local-date";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const SUGGESTIONS = ["Read 20 minutes", "Stretch", "Work out", "Drink 8 glasses of water", "In bed by 11"];

/** Habits and goals: tick today's habits off and see each streak, strength and last two weeks; below, the long-term goals. */
export function HabitsView() {
  const now = useNow();
  const today = now ? startOfDay(now) : null;
  const openHabit = useUI((s) => s.openHabit);
  const { progress, dueToday, doneToday, isPending } = useHabitProgress(today);
  const add = useAddHabit();
  const ready = Boolean(today) && !isPending;

  const lede = !ready
    ? " "
    : progress.length === 0
      ? "Nothing tracked yet."
      : dueToday.length === 0
        ? "Nothing due today."
        : doneToday === dueToday.length
          ? "Everything done for today."
          : `${doneToday} of ${dueToday.length} done today.`;

  return (
    <ViewFrame
      view="habits"
      actions={
        <ActionButton tone="gold" onClick={() => openHabit()}>
          <Plus />
          Add habit
        </ActionButton>
      }
    >
      <p className="label-caps min-h-[13px] text-[10.5px] tracking-[0.17em] text-gold">{today ? formatLongDate(today) : " "}</p>
      <h1 className="mt-2 font-display text-[34px] leading-[1.08] font-medium md:text-[38px]">Habits and goals</h1>
      <p className="mt-2 min-h-[21px] text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">{lede}</p>

      {!ready ? (
        <Skeleton className="mt-[18px] h-48" />
      ) : progress.length === 0 ? (
        <section className="mt-6 rounded-lg border border-line bg-panel px-5 py-7 md:px-8">
          <p className="label-caps text-gold">Getting started</p>
          <h2 className="mt-2 font-display text-[24px] leading-tight font-medium">Small things, every day.</h2>
          <p className="mt-2 max-w-[480px] text-[14.5px] leading-relaxed text-ink-2">
            Tick a habit off each day it is done. The streak counts days in a row; the strength grows slowly and only dips when you miss, so one bad day
            does not wipe out the work.
          </p>
          <p className="mt-4 text-[13px] text-ink-3">Start with one:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUGGESTIONS.map((name, i) => (
              <button
                key={name}
                type="button"
                onClick={() => add.mutate({ id: crypto.randomUUID(), name, days: 127, position: i })}
                className="flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-[13px] text-ink-2 outline-none hover:border-gold-line hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-11 pointer-coarse:text-[14px]"
              >
                <Plus className="size-3.5" /> {name}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <Card title="Your habits" className="mt-[18px]" aside={<span className="ml-auto text-[11.5px] text-ink-3">Last 14 days</span>}>
          <ul className="divide-y divide-line">
            {progress.map((p) => (
              <HabitRow key={p.habit.id} item={p} today={today as Date} onEdit={() => openHabit(p.habit.id)} />
            ))}
          </ul>
        </Card>
      )}

      <GoalsSection />

      <AddFab label="Add habit" onClick={() => openHabit()} />
    </ViewFrame>
  );
}

function HabitRow({ item, today, onEdit }: { item: HabitProgress; today: Date; onEdit: () => void }) {
  const toggle = useToggleCheck();
  const { habit, done, streak } = item;
  const days = recentDays(today, 14);
  const todayKey = toISODate(today);
  const dueToday = isDue(habit.days, today);

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={streak.doneToday}
        aria-label={habit.name}
        onClick={() => toggle.mutate({ habitId: habit.id, date: todayKey, done: !streak.doneToday })}
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full border-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:size-11",
          streak.doneToday ? "border-gold bg-gold text-black" : streak.atRisk ? "border-gold-line text-transparent" : "border-line-strong text-transparent hover:border-ink-4",
        )}
      >
        <Check className="size-[18px]" strokeWidth={2.5} />
      </button>

      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left outline-none focus-visible:underline">
        <span className="block truncate text-[14.5px] text-ink pointer-coarse:text-[15.5px]">{habit.name}</span>
        <span className="line-clamp-2 block text-[12px] text-ink-3 pointer-coarse:text-[13px]">
          {describeDays(habit.days)}
          {!dueToday && " · not due today"}
          {streak.atRisk && <span className="text-gold"> · streak at risk</span>}
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-4">
        <div className="text-right">
          <div className="font-display text-[20px] leading-none font-medium">{streak.count}</div>
          <div className="label-caps mt-0.5 text-[8.5px] text-ink-3">{streak.count === 1 ? "day" : "days"}</div>
        </div>
        <div className="w-16" title="Strength: grows with every day done, dips a little with every day missed">
          <div className="h-1.5 overflow-hidden rounded-full" style={{ background: "rgb(233 180 0 / 0.16)" }}>
            <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round(item.strength * 100)}%` }} />
          </div>
          <div className="mt-1 text-right text-[10.5px] text-ink-3 tabular">{Math.round(item.strength * 100)}% strong</div>
        </div>
      </div>

      <div className="flex w-full items-center gap-[3px] pl-12 pointer-coarse:pl-14" aria-label={`${habit.name}, the last 14 days`} role="group">
        {days.map((d) => {
          const key = toISODate(d);
          const due = isDue(habit.days, d);
          const isDone = done.has(key);
          const before = key < item.since;
          return (
            <button
              key={key}
              type="button"
              disabled={before}
              aria-label={`${formatShortDate(d)}: ${isDone ? "done" : due ? "not done" : "not due"}`}
              aria-pressed={isDone}
              onClick={() => toggle.mutate({ habitId: habit.id, date: key, done: !isDone })}
              className={cn(
                "h-5 min-w-0 flex-1 rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-gold/60 disabled:opacity-30 pointer-coarse:h-7",
                isDone ? "bg-gold" : due ? "bg-[#262626] hover:bg-[#333]" : "bg-[#161616]",
                key === todayKey && !isDone && "ring-1 ring-gold-line",
              )}
            />
          );
        })}
      </div>
    </li>
  );
}
