"use client";

import { useState } from "react";
import { Dumbbell, ListPlus, Play } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { AddFab } from "@/components/common/add-fab";
import { Card, Skeleton } from "@/components/common/card";
import { chipButton } from "@/components/common/sheet";
import { ViewFrame } from "@/components/common/view-frame";
import { useBeginWorkout } from "@/components/workouts/workout-panel";
import { formatShortDate, weekdayName } from "@/lib/dates";
import { daysBetween } from "@/lib/domain/local-date";
import type { WeightUnit } from "@/lib/domain/units";
import { formatLift, formatVolume, liftIn, workoutName } from "@/lib/domain/workouts";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { useWorkoutData, type WorkoutStats } from "@/lib/workouts/use-workouts";

/** "today", "yesterday", "Tuesday", or a date further back. */
export function relativeDay(iso: string, now: Date): string {
  const d = new Date(iso);
  const days = daysBetween(d, now);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return weekdayName(d);
  return formatShortDate(d);
}

/** "4 exercises · 14 sets · 9,240 lb · 52 min". */
export function workoutLine(h: WorkoutStats, unit: WeightUnit): string {
  const s = h.summary;
  return [
    `${s.exercises} ${s.exercises === 1 ? "exercise" : "exercises"}`,
    `${s.sets} ${s.sets === 1 ? "set" : "sets"}`,
    s.volumeKg ? formatVolume(s.volumeKg, unit) : null,
    s.minutes ? `${s.minutes} min` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Level Up's workouts: what is going now, the history with its records, routines, and each exercise's best. */
export function WorkoutsView() {
  const now = useNow();
  const data = useWorkoutData(now);
  const begin = useBeginWorkout();
  const openWorkout = useUI((s) => s.openWorkout);
  const openRoutine = useUI((s) => s.openRoutine);
  const [allHistory, setAllHistory] = useState(false);
  const [allBests, setAllBests] = useState(false);
  const active = data.active;
  const last = data.history[0];
  const unit = data.unit;

  let lede: React.ReactNode = " ";
  if (data.ready && now) {
    if (active) {
      lede = (
        <>
          <b className="font-medium text-ink">{workoutName(active.workout)} is going.</b> {active.summary.sets} {active.summary.sets === 1 ? "set" : "sets"} ticked off so far.
        </>
      );
    } else if (last) {
      lede = (
        <>
          <b className="font-medium text-ink">
            {data.week.workouts} {data.week.workouts === 1 ? "workout" : "workouts"} this week.
          </b>{" "}
          The last was {workoutName(last.workout)}, {relativeDay(last.workout.started_at, now)}.
        </>
      );
    } else {
      lede = "No workouts yet. Start one, or set up a routine first.";
    }
  }

  const daysSince = last && now ? daysBetween(new Date(last.workout.started_at), now) : null;

  return (
    <ViewFrame
      view="workouts"
      actions={
        <>
          <ActionButton onClick={() => openRoutine()}>
            <ListPlus />
            New routine
          </ActionButton>
          <ActionButton tone="gold" onClick={() => openWorkout(null)}>
            <Dumbbell />
            {active ? "Back to workout" : "Start workout"}
          </ActionButton>
        </>
      }
    >
      <p className="label-caps text-[10.5px] tracking-[0.17em] text-gold">Level Up</p>
      <h1 className="mt-2 font-display text-[34px] leading-[1.08] font-medium md:text-[38px]">Workouts</h1>
      <p className="mt-2 min-h-[21px] text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">{lede}</p>

      {!data.ready ? (
        <div className="mt-[18px] space-y-3">
          <div className="grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
          <Skeleton className="h-56" />
        </div>
      ) : (
        <>
          <div className="mt-[18px] grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
            <Stat label="This week" value={String(data.week.workouts)} unit={data.week.workouts === 1 ? "workout" : "workouts"} note={`${data.week.sets} sets, Monday on`} />
            <Stat label="Lifted this week" value={formatVolume(data.week.volumeKg, unit).replace(` ${unit}`, "")} unit={unit} note="Weight × reps" />
            <Stat label="New bests" value={String(data.week.records)} unit="this week" note={`${data.records} in all`} />
            <Stat
              label="Last workout"
              value={daysSince === null ? "—" : daysSince === 0 ? "Today" : String(daysSince)}
              unit={daysSince ? (daysSince === 1 ? "day ago" : "days ago") : undefined}
              note={last ? workoutName(last.workout) : "None yet"}
            />
          </div>

          <div className="mt-3 grid grid-cols-1 items-start gap-3.5 @[700px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-3">
              {active && (
                <Card title="Going now" aside={<span className="ml-auto text-[11.5px] text-ink-3">Started {new Date(active.workout.started_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}>
                  <button type="button" onClick={() => openWorkout(active.workout.id)} className="flex w-full items-center gap-3 px-3.5 py-3 text-left outline-none hover:bg-hover focus-visible:bg-hover" data-active-workout>
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold text-black">
                      <Dumbbell className="size-5" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium">{workoutName(active.workout)}</span>
                      <span className="block truncate text-[12px] text-ink-3">{workoutLine(active, unit)}</span>
                    </span>
                    <span className="shrink-0 text-[12.5px] text-gold">Open</span>
                  </button>
                </Card>
              )}

              <Card title="History" aside={<span className="ml-auto text-[11.5px] text-ink-3">{data.history.length ? `${data.history.length} finished` : ""}</span>}>
                {data.history.length === 0 ? (
                  <p className="px-3.5 py-3 text-[13.5px] leading-relaxed text-ink-3">Finished workouts show here, with any records you set.</p>
                ) : (
                  <>
                    <ul className="divide-y divide-line">
                      {(allHistory ? data.history : data.history.slice(0, 8)).map((h) => (
                        <li key={h.workout.id}>
                          <button type="button" onClick={() => openWorkout(h.workout.id)} className="block w-full px-3.5 py-2.5 text-left outline-none hover:bg-hover focus-visible:bg-hover" data-workout={h.workout.id}>
                            <span className="flex items-baseline gap-2">
                              <span className="min-w-0 flex-1 truncate text-[14px] font-medium pointer-coarse:text-[15px]">{workoutName(h.workout)}</span>
                              {h.records > 0 && (
                                <span className="shrink-0 rounded-full bg-gold px-1.5 py-0.5 text-[10px] leading-tight font-bold text-black">
                                  {h.records} {h.records === 1 ? "PR" : "PRs"}
                                </span>
                              )}
                              <span className="shrink-0 text-[12px] text-ink-3">{now ? relativeDay(h.workout.started_at, now) : ""}</span>
                            </span>
                            <span className="mt-0.5 block truncate text-[12px] text-ink-3 pointer-coarse:text-[13px]">{workoutLine(h, unit)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {data.history.length > 8 && (
                      <button type="button" onClick={() => setAllHistory((v) => !v)} className="w-full border-t border-line px-3.5 py-2.5 text-left text-[12.5px] text-ink-2 hover:text-ink">
                        {allHistory ? "Show fewer" : `Show all ${data.history.length}`}
                      </button>
                    )}
                  </>
                )}
              </Card>
            </div>

            <div className="flex min-w-0 flex-col gap-3">
              <Card
                title="Routines"
                aside={
                  <button type="button" onClick={() => openRoutine()} className={cn(chipButton, "ml-auto h-7 border-line-strong px-2.5 text-ink-2 hover:text-ink")}>
                    <ListPlus className="size-3.5" strokeWidth={1.8} />
                    New
                  </button>
                }
              >
                {data.routines.length === 0 ? (
                  <p className="px-3.5 py-3 text-[13.5px] leading-relaxed text-ink-3">A routine is a workout you do again and again, like “Push day”. Start it in one tap.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {data.routines.map((r) => (
                      <li key={r.id} className="flex items-center gap-2 pr-3" data-routine={r.name}>
                        <button type="button" onClick={() => openRoutine({ id: r.id })} className="min-w-0 flex-1 px-3.5 py-2.5 text-left outline-none hover:text-gold focus-visible:text-gold">
                          <span className="block truncate text-[14px] font-medium pointer-coarse:text-[15px]">{r.name}</span>
                          <span className="block truncate text-[12px] text-ink-3">
                            {r.exercises.length} {r.exercises.length === 1 ? "exercise" : "exercises"} · {r.exercises.reduce((n, e) => n + e.sets, 0)} sets
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => begin(r, active?.workout ?? null)}
                          disabled={Boolean(active)}
                          aria-label={`Start ${r.name}`}
                          className={cn(chipButton, "shrink-0 border-gold-line text-gold disabled:opacity-40")}
                        >
                          <Play className="size-3.5" strokeWidth={1.9} />
                          Start
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card title="Bests" aside={<span className="ml-auto text-[11.5px] text-ink-3">Heaviest · estimated max</span>}>
                {data.book.bests.length === 0 ? (
                  <p className="px-3.5 py-3 text-[13.5px] text-ink-3">Your heaviest lift for each exercise shows here once you finish a workout.</p>
                ) : (
                  <>
                    <ul className="divide-y divide-line">
                      {(allBests ? data.book.bests : data.book.bests.slice(0, 8)).map((b) => (
                        <li key={b.exercise} className="flex items-baseline gap-3 px-3.5 py-2.5" data-best={b.exercise}>
                          <span className="min-w-0 flex-1 truncate text-[13.5px] pointer-coarse:text-[14.5px]">{b.exercise}</span>
                          <span className="shrink-0 text-[13px] font-medium tabular">{b.best_weight_kg ? formatLift(Number(b.best_weight_kg), unit) : `${b.best_reps} reps`}</span>
                          <span className="w-16 shrink-0 text-right text-[12px] text-ink-3 tabular">{b.best_e1rm_kg ? liftIn(Number(b.best_e1rm_kg), unit) : "—"}</span>
                        </li>
                      ))}
                    </ul>
                    {data.book.bests.length > 8 && (
                      <button type="button" onClick={() => setAllBests((v) => !v)} className="w-full border-t border-line px-3.5 py-2.5 text-left text-[12.5px] text-ink-2 hover:text-ink">
                        {allBests ? "Show fewer" : `Show all ${data.book.bests.length}`}
                      </button>
                    )}
                  </>
                )}
              </Card>
            </div>
          </div>
        </>
      )}

      <AddFab label={active ? "Back to workout" : "Start workout"} onClick={() => openWorkout(null)} />
    </ViewFrame>
  );
}

export function Stat({ label, value, unit, note }: { label: string; value: string; unit?: string; note: string }) {
  return (
    <div className="flex min-h-20 min-w-0 flex-col justify-center rounded-lg border border-line bg-panel px-3.5 py-[11px]">
      <div className="label-caps mb-1.5 text-[9.5px] text-ink-3">{label}</div>
      <div className="truncate font-display text-[29px] leading-[1.02] font-medium tabular">
        {value}
        {unit && <small className="ml-[5px] font-sans text-[12.5px] font-normal text-ink-2">{unit}</small>}
      </div>
      <div className="mt-[5px] truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{note}</div>
    </div>
  );
}
