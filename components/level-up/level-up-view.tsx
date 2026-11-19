"use client";

import Link from "next/link";
import { useState } from "react";
import { Dumbbell, Flag, Lock, Moon, Plus } from "lucide-react";
import { BarChart, type BarDatum, type Tick } from "@/components/charts/bar-chart";
import { HeatLegend, Heatmap, type HeatCell, type HeatLevel } from "@/components/charts/heatmap";
import { ValueLine } from "@/components/charts/value-line";
import { ActionButton } from "@/components/common/action-button";
import { AddFab } from "@/components/common/add-fab";
import { Card, Skeleton } from "@/components/common/card";
import { chipButton } from "@/components/common/sheet";
import { ViewFrame } from "@/components/common/view-frame";
import { GoalBar, NumberUpdate, PaceTag, deadlineText, goalLine, useMarkReached } from "@/components/goals/goal-parts";
import { useHabitProgress, type HabitProgress } from "@/components/habits/habit-progress";
import { Stat } from "@/components/workouts/workouts-view";
import { useSleepLogs } from "@/lib/data/sleep";
import type { SleepLog } from "@/lib/data/types";
import { formatLongDate, formatShortDate, startOfDay, weekdayInitial } from "@/lib/dates";
import { formatMoney } from "@/lib/domain/goals";
import { doneShare, habitHistory, historyLevel, workoutsByWeek, type HabitLike, type HistoryDay } from "@/lib/domain/level-up";
import { formatTimeOfDay, fromISODate, toISODate } from "@/lib/domain/local-date";
import { QUALITY_LABEL, SLEEP_LINE_MINUTES, averageSleep, formatSleep, recentNights } from "@/lib/domain/sleep";
import { workoutName } from "@/lib/domain/workouts";
import { percent, useGoalData, type GoalStats } from "@/lib/goals/use-goals";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { useWorkoutData, type WorkoutData } from "@/lib/workouts/use-workouts";

// Level Up: sleep, workouts, habits over months, savings and projects, each
// with a chart. Everything here is worked out on the device from the
// student's own logs; nobody else sees it.

const NIGHTS = 14;
const WORKOUT_WEEKS = 8;
const HABIT_WEEKS = 26;

const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const monthName = new Intl.DateTimeFormat("en-US", { month: "long" });

export function LevelUpView() {
  const now = useNow();
  const today = now ? startOfDay(now) : null;
  const todayKey = today ? toISODate(today) : "";
  const workouts = useWorkoutData(now);
  const sleep = useSleepLogs();
  const habits = useHabitProgress(today);
  const goals = useGoalData(now);
  useMarkReached(goals);
  const openSleep = useUI((s) => s.openSleep);
  const openWorkout = useUI((s) => s.openWorkout);

  const ready = Boolean(today) && workouts.ready && !sleep.isPending && !habits.isPending && goals.ready;
  const logs = sleep.data ?? [];
  const average = ready ? averageSleep(logs, todayKey, 7) : null;
  const habitLikes = habits.progress.map(historyHabit);
  const share = today && habitLikes.length ? doneShare(habitLikes, today, 30) : null;
  const savings = goals.going.filter((g) => g.goal.measure === "money");
  const saved = savings.reduce((n, g) => n + (g.progress.current ?? 0), 0);
  const savingFor = savings.reduce((n, g) => n + Number(g.goal.target_value ?? 0), 0);
  const lastFour = today ? workoutsByWeek(workouts.history.map(asWeekItem), today, 4).reduce((n, w) => n + w.workouts, 0) : 0;

  let lede: React.ReactNode = " ";
  if (ready) {
    const bits: string[] = [];
    if (average) bits.push(`Sleeping ${formatSleep(average.minutes)} a night, on average.`);
    if (workouts.history.length || workouts.active) bits.push(`${workouts.week.workouts} ${workouts.week.workouts === 1 ? "workout" : "workouts"} so far this week.`);
    lede = bits.length ? bits.join(" ") : "Log sleep and workouts here. Your habits' history and savings fill in on their own.";
  }

  return (
    <ViewFrame
      view="level-up"
      actions={
        <>
          <ActionButton onClick={() => openSleep(null)}>
            <Moon />
            Log sleep
          </ActionButton>
          <ActionButton tone="gold" onClick={() => openWorkout(null)}>
            <Dumbbell />
            {workouts.active ? "Back to workout" : "Start workout"}
          </ActionButton>
        </>
      }
    >
      <p className="label-caps min-h-[13px] text-[10.5px] tracking-[0.17em] text-gold">{today ? formatLongDate(today) : " "}</p>
      <h1 className="mt-2 font-display text-[34px] leading-[1.08] font-medium md:text-[38px]">Level Up</h1>
      <p className="mt-2 min-h-[21px] text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">{lede}</p>
      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-ink-3 pointer-coarse:text-[13px]">
        <Lock className="size-3.5" strokeWidth={1.8} />
        Private to you, on this device.
      </p>

      {!ready || !today ? (
        <div className="mt-[18px] space-y-3">
          <div className="grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 @[700px]:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      ) : (
        <>
          <div className="mt-[18px] grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
            <Stat label="Sleep" value={average ? formatSleep(average.minutes) : "—"} note={average ? (average.logged === 7 ? "Last 7 nights" : `${average.logged} of last 7 nights`) : "Log last night"} />
            <Stat label="Workouts" value={String(workouts.week.workouts)} unit="this week" note={`${lastFour} in the last 4 weeks`} />
            <Stat label="Habits" value={share ? percent(share.share) : "—"} unit={share ? "done" : undefined} note={share ? "Of due days, last 30" : "No habits yet"} />
            <Stat label="Saved" value={savings.length ? formatMoney(saved) : "—"} note={savings.length ? `Of ${formatMoney(savingFor)}` : "No savings goal yet"} />
          </div>

          <div className="mt-3 grid grid-cols-1 items-start gap-3 @[700px]:grid-cols-2">
            <SleepCard logs={logs} today={todayKey} />
            <WorkoutsCard data={workouts} goals={goals.going.filter((g) => g.goal.measure === "lift")} today={today} />
            <HabitHistoryCard progress={habits.progress} today={today} className="@[700px]:col-span-2" />
            <SavingsCard savings={savings} today={todayKey} />
            <ProjectsCard projects={goals.going.filter((g) => g.goal.measure === "steps")} />
          </div>
        </>
      )}

      <AddFab label="Log sleep" onClick={() => openSleep(null)} />
    </ViewFrame>
  );
}

/** A habit for the history: due from the day it started, or its first tick if that was filled in earlier. */
function historyHabit(p: HabitProgress): HabitLike {
  let since = p.since;
  for (const day of p.done) if (day < since) since = day;
  return { days: p.habit.days, since, done: p.done };
}

const asWeekItem = (h: WorkoutData["history"][number]) => ({ started_at: h.workout.started_at, sets: h.summary.sets });

function AsideButton({ onClick, children, label }: { onClick: () => void; children: React.ReactNode; label?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cn(chipButton, "ml-auto h-7 border-gold-line px-2.5 text-gold pointer-coarse:h-9")}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- sleep

function SleepCard({ logs, today }: { logs: SleepLog[]; today: string }) {
  const openSleep = useUI((s) => s.openSleep);
  const nights = recentNights(logs, today, NIGHTS);
  const last = nights[nights.length - 1].log;
  const longest = Math.max(0, ...nights.map((n) => n.log?.minutes ?? 0)) / 60;
  const max = Math.max(10, Math.ceil(longest / 2) * 2);
  const ticks: Tick[] = [
    { value: 0, label: "0" },
    { value: 4, label: "4h" },
    { value: SLEEP_LINE_MINUTES / 60, label: "8h", reference: true },
    ...(max >= 12 ? [{ value: 12, label: "12h" }] : []),
  ];
  const data: BarDatum[] = nights.map((n) => {
    const day = fromISODate(n.night);
    return {
      key: n.night,
      value: n.log ? n.log.minutes / 60 : null,
      axis: weekdayInitial(day),
      name: `${formatShortDate(day)} night`,
      display: n.log ? formatSleep(n.log.minutes) : "Not logged",
      detail: n.log ? [`${formatTimeOfDay(n.log.bed_at)} to ${formatTimeOfDay(n.log.wake_at)}`, n.log.quality ? QUALITY_LABEL[n.log.quality] : null].filter(Boolean).join(" · ") : undefined,
    };
  });
  return (
    <Card
      title="Sleep"
      aside={
        <AsideButton onClick={() => openSleep(null)}>
          <Moon className="size-3.5" strokeWidth={1.8} />
          Log sleep
        </AsideButton>
      }
    >
      <div className="px-3.5 pt-3 pb-3" data-sleep-card>
        <p className="text-[13px] text-ink-2 pointer-coarse:text-[14px]">
          {last ? (
            <button type="button" onClick={() => openSleep(nights[nights.length - 1].night)} className="text-left outline-none hover:text-ink focus-visible:text-ink">
              Last night <b className="font-medium text-ink tabular">{formatSleep(last.minutes)}</b>, {formatTimeOfDay(last.bed_at)} to {formatTimeOfDay(last.wake_at)}.
            </button>
          ) : (
            "Last night is not logged yet."
          )}
        </p>
        <BarChart className="mt-3" data={data} max={max} ticks={ticks} label={`Sleep, the last ${NIGHTS} nights`} head={["Night", "Sleep"]} />
        <p className="mt-1 text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">The dashed line is 8 hours. Point at or tap a night for its times.</p>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- workouts

function WorkoutsCard({ data, goals, today }: { data: WorkoutData; goals: GoalStats[]; today: Date }) {
  const openWorkout = useUI((s) => s.openWorkout);
  const weeks = workoutsByWeek(data.history.map(asWeekItem), today, WORKOUT_WEEKS);
  const total = weeks.reduce((n, w) => n + w.workouts, 0);
  const most = Math.max(3, ...weeks.map((w) => w.workouts));
  const ticks: Tick[] = (most <= 4 ? Array.from({ length: most + 1 }, (_, i) => i) : [0, Math.round(most / 2), most]).map((v) => ({ value: v, label: String(v) }));
  const bars: BarDatum[] = weeks.map((w, i) => {
    const start = fromISODate(w.week);
    const last = i === weeks.length - 1;
    return {
      key: w.week,
      value: w.workouts,
      axis: (weeks.length - 1 - i) % 2 === 0 ? monthDay.format(start) : "",
      name: last ? "This week" : `Week of ${monthDay.format(start)}`,
      display: `${w.workouts} ${w.workouts === 1 ? "workout" : "workouts"}`,
      detail: w.sets ? `${w.sets} sets` : undefined,
    };
  });
  return (
    <Card
      title="Workouts"
      aside={
        <Link href="/workouts" className="ml-auto text-[11.5px] text-ink-3 hover:text-ink pointer-coarse:text-[12.5px]">
          All workouts
        </Link>
      }
    >
      <div className="px-3.5 pt-3 pb-3" data-workouts-card>
        <p className="text-[13px] text-ink-2 pointer-coarse:text-[14px]">
          {data.active ? (
            <>
              <b className="font-medium text-ink">{workoutName(data.active.workout)}</b> is going.
            </>
          ) : total >= WORKOUT_WEEKS ? (
            `${total} in the last ${WORKOUT_WEEKS} weeks, about ${(Math.round((total / WORKOUT_WEEKS) * 10) / 10).toLocaleString("en-US")} a week.`
          ) : total ? (
            `${total} ${total === 1 ? "workout" : "workouts"} in the last ${WORKOUT_WEEKS} weeks.`
          ) : (
            "No workouts in the last 8 weeks."
          )}
        </p>
        <BarChart className="mt-3" data={bars} max={most} ticks={ticks} label={`Workouts each week, the last ${WORKOUT_WEEKS} weeks`} head={["Week", "Workouts"]} height={104} />
        {goals.length > 0 && (
          <ul className="mt-2 space-y-2.5 border-t border-line pt-2.5">
            {goals.map((s) => (
              <li key={s.goal.id} data-lift-goal={s.goal.title}>
                <span className="flex items-baseline gap-2 text-[13px] pointer-coarse:text-[14px]">
                  <span className="min-w-0 flex-1 truncate">{s.goal.title}</span>
                  <PaceTag s={s} />
                </span>
                <GoalBar s={s} className="mt-1.5" />
                <span className="mt-1 block truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{goalLine(s)}</span>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => openWorkout(null)} className={cn(chipButton, "mt-3 border-gold-line text-gold")}>
          <Dumbbell className="size-3.5" strokeWidth={1.8} />
          {data.active ? "Back to workout" : "Start a workout"}
        </button>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- habits

const ALL_LEGEND: { level: HeatLevel; text: string }[] = [
  { level: 0, text: "None done" },
  { level: 1, text: "Some" },
  { level: 2, text: "Most" },
  { level: 3, text: "All" },
  { level: null, text: "Nothing due" },
];
const ONE_LEGEND: { level: HeatLevel; text: string }[] = [
  { level: 3, text: "Done" },
  { level: 0, text: "Missed" },
  { level: null, text: "Not due" },
];

function HabitHistoryCard({ progress, today, className }: { progress: HabitProgress[]; today: Date; className?: string }) {
  const [pick, setPick] = useState<string | null>(null);
  const chosen = pick ? progress.filter((p) => p.habit.id === pick) : progress;
  const one = pick !== null && chosen.length === 1;
  const todayKey = toISODate(today);
  const grid = habitHistory(chosen.map(historyHabit), today, HABIT_WEEKS);

  // Today is still open: nothing done yet is not a miss.
  const cell = (d: HistoryDay | null): HeatCell => {
    if (!d) return null;
    const when = formatShortDate(fromISODate(d.date));
    const open = d.date === todayKey && d.done < d.due;
    if (one) {
      if (!d.due) return { date: d.date, level: null, tip: `${when}: not due` };
      if (d.done) return { date: d.date, level: 3, tip: `${when}: done` };
      return { date: d.date, level: open ? null : 0, tip: `${when}: ${open ? "not done yet" : "missed"}` };
    }
    if (!d.due) return { date: d.date, level: null, tip: `${when}: nothing due` };
    return { date: d.date, level: open && d.done === 0 ? null : historyLevel(d), tip: `${when}: ${d.done} of ${d.due} done${open ? " so far" : ""}` };
  };
  const columns = grid.map((week) => week.map(cell));

  // Totals, by month for the table and over the whole grid for the summary, leaving out an open today.
  const months = new Map<string, { done: number; due: number }>();
  let done = 0;
  let due = 0;
  for (const week of grid)
    for (const d of week) {
      if (!d || !d.due || (d.date === todayKey && d.done < d.due)) continue;
      done += d.done;
      due += d.due;
      const month = d.date.slice(0, 7);
      const row = months.get(month) ?? { done: 0, due: 0 };
      row.done += d.done;
      row.due += d.due;
      months.set(month, row);
    }
  const rows: [string, string][] = [...months].map(([month, m]) => {
    const [y, mo] = month.split("-").map(Number);
    return [monthName.format(new Date(y, mo - 1, 1)), `${m.done} of ${m.due} (${percent(m.done / m.due)})`];
  });
  const name = one ? chosen[0].habit.name : null;
  const summary = !due ? "Nothing was due yet." : one ? `${name}: done on ${percent(done / due)} of the days it was due.` : `Done on ${percent(done / due)} of the days habits were due.`;

  return (
    <Card title="Habit history" className={className} aside={<span className="ml-auto text-[11.5px] text-ink-3">{HABIT_WEEKS} weeks</span>}>
      <div className="px-3.5 pt-3 pb-3.5" data-habit-history>
        {progress.length === 0 ? (
          <p className="text-[13.5px] leading-relaxed text-ink-3">
            Add a habit on{" "}
            <Link href="/habits" className="text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink">
              Habits and goals
            </Link>{" "}
            and every day you tick it off fills in here, months at a time.
          </p>
        ) : (
          <>
            <div role="radiogroup" aria-label="Which habits" className="flex flex-wrap gap-1.5">
              {[{ id: null as string | null, name: "All habits" }, ...progress.map((p) => ({ id: p.habit.id as string | null, name: p.habit.name }))].map((o) => (
                <button
                  key={o.id ?? "all"}
                  type="button"
                  role="radio"
                  aria-checked={pick === o.id}
                  onClick={() => setPick(o.id)}
                  className={cn(
                    "h-8 max-w-[180px] truncate rounded-full border px-3 text-[12.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:px-3.5 pointer-coarse:text-[14px]",
                    pick === o.id ? "border-gold bg-gold-soft text-gold" : "border-line-strong text-ink-2 hover:border-ink-4 hover:text-ink",
                  )}
                >
                  {o.name}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-ink-2 pointer-coarse:text-[14px]">{summary}</p>
            <div className="mt-3">
              <Heatmap columns={columns} today={todayKey} label={one ? `${name}, day by day, the last ${HABIT_WEEKS} weeks` : `Habits done each day, the last ${HABIT_WEEKS} weeks`} rows={rows} />
            </div>
            <div className="mt-2.5">
              <HeatLegend items={one ? ONE_LEGEND : ALL_LEGEND} />
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- goals

function SavingsCard({ savings, today }: { savings: GoalStats[]; today: string }) {
  const openGoal = useUI((s) => s.openGoal);
  return (
    <Card
      title="Savings"
      aside={
        <AsideButton onClick={() => openGoal(null, { measure: "money" })} label="Add a savings goal">
          <Plus className="size-3.5" strokeWidth={1.9} />
          Add
        </AsideButton>
      }
    >
      {savings.length === 0 ? (
        <p className="px-3.5 py-3 text-[13.5px] leading-relaxed text-ink-3">Saving up for something? Set the amount, add to it as you go, and watch it climb here.</p>
      ) : (
        <ul className="divide-y divide-line">
          {savings.map((s) => {
            const target = Number(s.goal.target_value ?? 0);
            return (
              <li key={s.goal.id} className="px-3.5 pt-3 pb-3.5" data-saving={s.goal.title}>
                <button type="button" onClick={() => openGoal(s.goal.id)} className="flex w-full items-baseline gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
                  <span className="min-w-0 flex-1 truncate font-display text-[18px] leading-tight font-medium">{s.goal.title}</span>
                  <PaceTag s={s} />
                </button>
                <p className="mt-0.5 text-[13px] text-ink-2 pointer-coarse:text-[14px]">
                  {goalLine(s)} <span className="text-ink-3">· {percent(s.progress.fraction)}</span>
                </p>
                <p className="text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{deadlineText(s)}</p>
                {/* A chart once there are two days of updates; until then, the bar. */}
                {s.series.length > 1 ? (
                  <div className="mt-2">
                    <ValueLine points={s.series} today={today} target={target || null} targetLabel={`Goal ${formatMoney(target)}`} format={formatMoney} label={`${s.goal.title}: saved over time`} />
                  </div>
                ) : (
                  <GoalBar s={s} className="mt-2.5" />
                )}
                <div className="mt-2.5">
                  <NumberUpdate s={s} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function ProjectsCard({ projects }: { projects: GoalStats[] }) {
  const openGoal = useUI((s) => s.openGoal);
  return (
    <Card
      title="Projects"
      aside={
        <AsideButton onClick={() => openGoal(null, { measure: "steps" })} label="Add a project">
          <Plus className="size-3.5" strokeWidth={1.9} />
          Add
        </AsideButton>
      }
    >
      {projects.length === 0 ? (
        <div className="px-3.5 py-3 text-[13.5px] leading-relaxed text-ink-3">
          <p>A project is a goal in steps, like applying to colleges or building a portfolio. Tick the steps off as you go.</p>
          <button type="button" onClick={() => openGoal(null, { measure: "steps" })} className={cn(chipButton, "mt-2.5 border-gold-line text-gold")}>
            <Flag className="size-3.5" strokeWidth={1.8} />
            Start a project
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {projects.map((s) => {
            const next = s.steps.find((step) => !step.done_at);
            return (
              <li key={s.goal.id}>
                <Link href="/habits" className="block px-3.5 py-3 outline-none hover:bg-hover focus-visible:bg-hover" data-project={s.goal.title}>
                  <span className="flex items-baseline gap-2 text-[14px] pointer-coarse:text-[15px]">
                    <span className="min-w-0 flex-1 truncate font-medium">{s.goal.title}</span>
                    <PaceTag s={s} />
                  </span>
                  <GoalBar s={s} className="mt-2" />
                  <span className="mt-1.5 flex gap-3 text-[11.5px] text-ink-3 tabular pointer-coarse:text-[12.5px]">
                    <span>{goalLine(s)}</span>
                    <span className="ml-auto">{deadlineText(s)}</span>
                  </span>
                  {next && <span className="mt-1 block truncate text-[12.5px] text-ink-2 pointer-coarse:text-[13.5px]">Next: {next.title}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
