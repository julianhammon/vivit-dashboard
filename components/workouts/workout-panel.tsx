"use client";

import { useState } from "react";
import { create } from "zustand";
import { Check, Dumbbell, ListPlus, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { inputClass } from "@/components/common/field";
import { SheetHeader, chipButton, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { now as stamp } from "@/lib/data/db";
import type { Routine, Workout, WorkoutSet } from "@/lib/data/types";
import { useAddSets, useDeleteWorkout, useRemoveSets, useStartWorkout, useUpdateSet, useUpdateWorkout, type SetDraft } from "@/lib/data/workouts";
import { formatShortDate } from "@/lib/dates";
import type { WeightUnit } from "@/lib/domain/units";
import { PR_LABEL, defaultWorkoutName, formatLift, formatVolume, groupSets, lastTime, liftIn, liftToKg, suggestExercises, summarize, workoutName } from "@/lib/domain/workouts";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { useSeconds } from "@/lib/use-seconds";
import { cn } from "@/lib/utils";
import { useWorkoutData, type WorkoutData } from "@/lib/workouts/use-workouts";

// ---------------------------------------------------------------- starting

/** The sets a routine starts a workout with, none ticked off yet. */
export function routineSets(routine: Pick<Routine, "exercises">, workoutId: string): SetDraft[] {
  return routine.exercises.flatMap((ex, position) =>
    Array.from({ length: Math.max(1, Math.min(10, ex.sets)) }, (_, i) => ({
      id: crypto.randomUUID(),
      workout_id: workoutId,
      exercise: ex.exercise,
      exercise_position: position,
      set_number: i + 1,
      reps: ex.reps,
      weight_kg: ex.weight_kg,
      done: false,
    })),
  );
}

/** Starts a workout, empty or from a routine, and shows it. One goes at a time. */
export function useBeginWorkout() {
  const start = useStartWorkout();
  const addSets = useAddSets();
  const openWorkout = useUI((s) => s.openWorkout);
  return (routine: Routine | null, going: Workout | null) => {
    if (going) return openWorkout(going.id);
    const id = crypto.randomUUID();
    const now = new Date();
    start.mutate({ id, name: routine?.name ?? defaultWorkoutName(now.getHours()), started_at: new Date(Math.floor(now.getTime() / 1000) * 1000).toISOString(), routine_id: routine?.id ?? null });
    if (routine?.exercises.length) addSets.mutate(routineSets(routine, id));
    openWorkout(id);
  };
}

// ---------------------------------------------------------------- rest timer

const REST_DEFAULT = 90;

const useRest = create<{ until: number | null; length: number; start: () => void; add: (seconds: number) => void; stop: () => void }>()((set) => ({
  until: null,
  length: REST_DEFAULT,
  start: () => set((s) => ({ until: Date.now() + s.length * 1000 })),
  add: (seconds) =>
    set((s) => {
      const length = Math.min(600, Math.max(15, s.length + seconds));
      return { length, until: s.until ? s.until + (length - s.length) * 1000 : null };
    }),
  stop: () => set({ until: null }),
}));

function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** A rest between sets: starts when a set is ticked off, with a little more or less time on tap. */
function RestBar() {
  const rest = useRest();
  const now = useSeconds();
  if (!rest.until || !now) return null;
  const left = rest.until - now.getTime();
  // Over: say so for half a minute, then step aside.
  if (left < -30_000) return null;
  const small = "grid h-8 min-w-11 place-items-center rounded-md border border-line-strong px-2 text-[12.5px] text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10";
  return (
    <div className="flex items-center gap-2 border-t border-line bg-panel px-4 py-2" data-rest>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] text-ink-3">{left > 0 ? "Rest" : "Rest is over"}</div>
        <div className={cn("font-display text-[22px] leading-none font-medium tabular", left <= 0 && "text-gold")}>{left > 0 ? clock(left) : "Next set"}</div>
      </div>
      {left > 0 && (
        <>
          <button type="button" className={small} onClick={() => rest.add(-15)} aria-label="Fifteen seconds less">
            −15
          </button>
          <button type="button" className={small} onClick={() => rest.add(15)} aria-label="Fifteen seconds more">
            +15
          </button>
        </>
      )}
      <button type="button" className={small} onClick={rest.stop}>
        {left > 0 ? "Skip" : "OK"}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- panel

/** A workout: going now, or one from the history to look at and fix. With nothing going, a way to start one. */
export function WorkoutPanel() {
  const panel = useUI((s) => s.workout);
  const close = useUI((s) => s.closeWorkout);
  return (
    <Dialog open={panel.open} onOpenChange={(open) => !open && close()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(true, true), "flex flex-col")}>
        <DialogTitle className="sr-only">Workout</DialogTitle>
        <DialogDescription className="sr-only">Exercises and sets, ticked off as you go.</DialogDescription>
        {panel.nonce > 0 && <PanelBody key={panel.nonce} id={panel.id} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}

function PanelBody({ id, onClose }: { id: string | null; onClose: () => void }) {
  const now = useNow();
  const data = useWorkoutData(now);
  if (!data.ready) {
    return (
      <>
        <SheetHeader title="Workout" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">Loading…</p>
      </>
    );
  }
  const workout = id ? data.newestFirst.find((w) => w.id === id) : data.active?.workout;
  if (workout) return <WorkoutBody key={workout.id} workout={workout} data={data} onClose={onClose} />;
  if (id) {
    return (
      <>
        <SheetHeader title="Workout" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">That workout is not here any more.</p>
      </>
    );
  }
  return <StartChooser data={data} onClose={onClose} />;
}

function StartChooser({ data, onClose }: { data: WorkoutData; onClose: () => void }) {
  const begin = useBeginWorkout();
  const openRoutine = useUI((s) => s.openRoutine);
  return (
    <>
      <SheetHeader title="Start a workout" onClose={onClose} />
      <div className="scroll-y min-h-0 flex-1 px-4 pt-4 pb-5">
        <button type="button" onClick={() => begin(null, null)} className={cn(primaryButton, "w-full")}>
          <Dumbbell className="size-4" strokeWidth={1.9} />
          Empty workout
        </button>
        <h3 className="label-caps mt-6 mb-2 text-[9.5px] text-ink-3">From a routine</h3>
        {data.routines.length === 0 ? (
          <p className="text-[13.5px] leading-relaxed text-ink-3">
            No routines yet. A routine is a list of exercises with sets and reps, like “Push day”. Make one, or save a finished workout as one.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {data.routines.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium pointer-coarse:text-[15px]">{r.name}</span>
                  <span className="block truncate text-[12px] text-ink-3">{r.exercises.map((e) => e.exercise).join(", ") || "No exercises"}</span>
                </span>
                <button type="button" onClick={() => begin(r, null)} className={cn(chipButton, "border-gold-line text-gold")}>
                  Start
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => openRoutine()} className={cn(chipButton, "mt-3 border-line-strong text-ink-2 hover:text-ink")}>
          <ListPlus className="size-3.5" strokeWidth={1.8} />
          New routine
        </button>
      </div>
    </>
  );
}

const key = (name: string) => name.trim().toLowerCase();

function WorkoutBody({ workout, data, onClose }: { workout: Workout; data: WorkoutData; onClose: () => void }) {
  const update = useUpdateWorkout();
  const addSets = useAddSets();
  const removeSets = useRemoveSets();
  const updateSet = useUpdateSet();
  const deleteWorkout = useDeleteWorkout();
  const openRoutine = useUI((s) => s.openRoutine);
  const stopRest = useRest((s) => s.stop);
  const sets = data.setsByWorkout.get(workout.id) ?? [];
  const groups = groupSets(sets);
  const going = !workout.ended_at;
  const before = data.book.before.get(workout.id);
  const [confirming, setConfirming] = useState(false);
  const unit = data.unit;

  const placeholderFor = (exercise: string, setNumber: number, own: WorkoutSet[]) => {
    const last = lastTime(exercise, data.newestFirst, data.setsByWorkout, workout);
    const fromLast = last[setNumber - 1] ?? last.at(-1);
    const previous = own.filter((s) => s.set_number < setNumber).at(-1);
    return { last: last[setNumber - 1] ?? null, reps: fromLast?.reps ?? previous?.reps ?? null, weightKg: fromLast?.weight_kg ?? previous?.weight_kg ?? null };
  };

  function addExercise(name: string) {
    const clean = name.trim().slice(0, 80);
    if (!clean) return;
    const position = groups.length ? Math.max(...groups.map((g) => g.position)) + 1 : 0;
    const last = lastTime(clean, data.newestFirst, data.setsByWorkout, workout);
    const count = Math.max(1, Math.min(6, last.length));
    addSets.mutate(
      Array.from({ length: count }, (_, i) => ({ id: crypto.randomUUID(), workout_id: workout.id, exercise: clean, exercise_position: position, set_number: i + 1, reps: null, weight_kg: null, done: false })),
    );
  }

  function removeExercise(position: number, exercise: string) {
    const own = sets.filter((s) => s.exercise_position === position);
    removeSets.mutate({ ids: own.map((s) => s.id) });
    toast(`Removed ${exercise}`, {
      action: {
        label: "Undo",
        onClick: () => addSets.mutate(own.map((s) => ({ id: s.id, workout_id: s.workout_id, exercise: s.exercise, exercise_position: s.exercise_position, set_number: s.set_number, reps: s.reps, weight_kg: s.weight_kg, done: s.done }))),
      },
    });
  }

  function finish(tickAll: boolean) {
    let finalSets = sets;
    if (tickAll) {
      finalSets = sets.map((s) => {
        if (s.done) return s;
        const own = sets.filter((x) => x.exercise_position === s.exercise_position);
        const hint = placeholderFor(s.exercise, s.set_number, own);
        const reps = s.reps ?? hint.reps;
        if (!reps) return s;
        const patch = { done: true, reps, weight_kg: s.weight_kg ?? hint.weightKg };
        updateSet.mutate({ set: s, patch });
        return { ...s, ...patch };
      });
    }
    const left = finalSets.filter((s) => !s.done);
    if (left.length === finalSets.length) {
      deleteWorkout(workout);
      stopRest();
      onClose();
      return;
    }
    if (left.length) removeSets.mutate({ ids: left.map((s) => s.id) });
    const ended = stamp();
    update.mutate({ workout, patch: { ended_at: ended } });
    stopRest();
    const summary = summarize({ started_at: workout.started_at, ended_at: ended }, finalSets);
    toast.success("Workout finished", {
      description: `${summary.exercises} ${summary.exercises === 1 ? "exercise" : "exercises"}, ${summary.sets} ${summary.sets === 1 ? "set" : "sets"}${summary.volumeKg ? `, ${formatVolume(summary.volumeKg, unit)} lifted` : ""}.`,
    });
    onClose();
  }

  const unticked = sets.filter((s) => !s.done).length;

  return (
    <>
      <SheetHeader title={<WorkoutTitle workout={workout} />} onClose={onClose}>
        {going ? <Elapsed since={workout.started_at} /> : <span className="text-[12.5px] text-ink-3">{formatShortDate(new Date(workout.started_at))}</span>}
      </SheetHeader>

      <div className="scroll-y min-h-0 flex-1 pb-4">
        {groups.length === 0 && (
          <p className="px-4 pt-5 text-[13.5px] leading-relaxed text-ink-3">Add the first exercise below. Each set you tick off counts; the weights from last time show in grey.</p>
        )}
        {groups.map((g) => {
          const best = before?.get(key(g.exercise));
          return (
            <section key={g.position} className="border-b border-line px-4 pt-3.5 pb-3" data-exercise={g.exercise}>
              <header className="flex items-center gap-2">
                <h3 className="min-w-0 flex-1 truncate font-display text-[18px] leading-tight font-medium">{g.exercise}</h3>
                {best && (
                  <span className="shrink-0 text-[11.5px] text-ink-3 tabular">
                    Best {best.best_weight_kg ? formatLift(Number(best.best_weight_kg), unit) : `${best.best_reps} reps`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeExercise(g.position, g.exercise)}
                  aria-label={`Remove ${g.exercise}`}
                  className="grid size-8 shrink-0 place-items-center rounded-md text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-10"
                >
                  <Trash2 className="size-4" strokeWidth={1.7} />
                </button>
              </header>
              <div className="mt-2 grid grid-cols-[28px_minmax(0,1fr)_76px_60px_44px] items-center gap-x-2 gap-y-1.5 text-[11px] text-ink-3">
                <span className="label-caps text-[9px]">Set</span>
                <span className="label-caps text-[9px]">Last time</span>
                <span className="label-caps text-center text-[9px]">{unit}</span>
                <span className="label-caps text-center text-[9px]">Reps</span>
                <span />
                {g.sets.map((s) => (
                  <SetRow key={s.id} set={s} unit={unit} hint={placeholderFor(g.exercise, s.set_number, g.sets)} record={data.book.records.get(s.id) ?? null} going={going} />
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const last = g.sets.at(-1);
                    addSets.mutate([{ id: crypto.randomUUID(), workout_id: workout.id, exercise: g.exercise, exercise_position: g.position, set_number: (last?.set_number ?? 0) + 1, reps: last?.reps ?? null, weight_kg: last?.weight_kg ?? null, done: false }]);
                  }}
                  className={cn(chipButton, "border-line-strong text-ink-2 hover:text-ink")}
                >
                  <Plus className="size-3.5" strokeWidth={1.9} />
                  Add set
                </button>
                {g.sets.length > 1 && (
                  <button type="button" onClick={() => removeSets.mutate({ ids: [g.sets.at(-1)!.id] })} className={cn(chipButton, "border-line-strong text-ink-3 hover:text-ink")}>
                    <Minus className="size-3.5" strokeWidth={1.9} />
                    Remove set
                  </button>
                )}
              </div>
            </section>
          );
        })}

        <AddExercise used={data.used} taken={groups.map((g) => g.exercise)} onAdd={addExercise} />

        <div className="px-4 pt-2">
          <Notes workout={workout} />
        </div>
      </div>

      {going && <RestBar />}

      <footer className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
        {confirming ? (
          <>
            <span className="w-full text-[13px] text-ink-2">
              {unticked} {unticked === 1 ? "set is" : "sets are"} not ticked off.
            </span>
            <button type="button" className={quietButton} onClick={() => finish(false)}>
              Leave them out
            </button>
            <button type="button" className={cn(primaryButton, "ml-auto")} onClick={() => finish(true)}>
              Tick them all and finish
            </button>
          </>
        ) : going ? (
          <>
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                deleteWorkout(workout);
                stopRest();
                onClose();
              }}
            >
              Discard
            </button>
            <button type="button" className={cn(primaryButton, "ml-auto")} onClick={() => (unticked && sets.some((s) => s.done) ? setConfirming(true) : finish(false))} data-finish>
              <Check className="size-4" strokeWidth={2} />
              Finish
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                deleteWorkout(workout);
                onClose();
              }}
            >
              Delete
            </button>
            <button type="button" className={quietButton} onClick={() => openRoutine({ fromWorkout: workout.id })} disabled={groups.length === 0}>
              Save as routine
            </button>
            <button type="button" className={cn(primaryButton, "ml-auto")} onClick={onClose}>
              Done
            </button>
          </>
        )}
      </footer>
    </>
  );
}

function Elapsed({ since }: { since: string }) {
  const now = useSeconds();
  return <span className="font-display text-[17px] leading-none text-gold tabular">{now ? clock(now.getTime() - Date.parse(since)) : ""}</span>;
}

function WorkoutTitle({ workout }: { workout: Workout }) {
  const update = useUpdateWorkout();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(workoutName(workout));
  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="max-w-full truncate text-left outline-none hover:text-gold focus-visible:text-gold" aria-label={`Rename ${workoutName(workout)}`}>
        {workoutName(workout)}
      </button>
    );
  }
  const save = () => {
    const clean = name.trim().slice(0, 80);
    if (clean && clean !== workout.name) update.mutate({ workout, patch: { name: clean } });
    setEditing(false);
  };
  return (
    <input
      aria-label="Workout name"
      autoFocus
      maxLength={80}
      value={name}
      onChange={(e) => setName(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && save()}
      className="h-8 w-[min(60vw,260px)] rounded-md border border-line-strong bg-main px-2 font-sans text-[15px] outline-none focus:border-gold-line pointer-coarse:text-[16px]"
    />
  );
}

const cell =
  "h-9 w-full rounded-md border border-line-strong bg-main px-1.5 text-center text-[14px] text-ink outline-none tabular placeholder:text-ink-4 focus:border-gold-line focus:ring-2 focus:ring-gold/30 pointer-coarse:h-11 pointer-coarse:text-[16px]";

function SetRow({
  set,
  unit,
  hint,
  record,
  going,
}: {
  set: WorkoutSet;
  unit: WeightUnit;
  hint: { last: WorkoutSet | null; reps: number | null; weightKg: number | null };
  record: keyof typeof PR_LABEL | null;
  going: boolean;
}) {
  const updateSet = useUpdateSet();
  const startRest = useRest((s) => s.start);
  const [weight, setWeight] = useState(set.weight_kg ? String(liftIn(set.weight_kg, unit)) : "");
  const [reps, setReps] = useState(set.reps ? String(set.reps) : "");

  const parsedWeight = () => {
    const n = Number(weight.replace(",", "."));
    return weight.trim() && Number.isFinite(n) && n > 0 && n < 2000 ? Math.round(liftToKg(n, unit) * 100) / 100 : null;
  };
  const parsedReps = () => {
    const n = Math.round(Number(reps));
    return reps.trim() && Number.isFinite(n) && n > 0 && n <= 1000 ? n : null;
  };

  function commit() {
    const patch: { weight_kg?: number | null; reps?: number | null } = {};
    const w = parsedWeight();
    const r = parsedReps();
    if (Math.abs((w ?? 0) - (set.weight_kg ?? 0)) > 0.001) patch.weight_kg = w;
    if (r !== set.reps) patch.reps = r;
    if (Object.keys(patch).length) updateSet.mutate({ set, patch });
  }

  function toggle() {
    if (set.done) return updateSet.mutate({ set, patch: { done: false } });
    const r = parsedReps() ?? hint.reps;
    if (!r) {
      toast("Put in the reps first");
      return;
    }
    const w = parsedWeight() ?? (weight.trim() ? null : hint.weightKg);
    setReps(String(r));
    if (w) setWeight(String(liftIn(w, unit)));
    updateSet.mutate({ set, patch: { done: true, reps: r, weight_kg: w } });
    if (going) startRest();
  }

  const last = hint.last;
  return (
    <>
      <span className="flex items-center text-[13px] font-medium text-ink-2 tabular" data-set={set.set_number}>
        {record ? (
          <span title={PR_LABEL[record]} aria-label={`Set ${set.set_number}, new record: ${PR_LABEL[record]}`} className="rounded-full bg-gold px-1.5 py-0.5 text-[9.5px] leading-none font-bold text-black" data-record={record}>
            PR
          </span>
        ) : (
          set.set_number
        )}
      </span>
      <span className="truncate text-[12.5px] text-ink-3 tabular">{last ? `${last.weight_kg ? `${liftIn(last.weight_kg, unit)} × ` : "× "}${last.reps ?? "—"}` : "—"}</span>
      <input
        aria-label={`Set ${set.set_number} weight in ${unit}`}
        inputMode="decimal"
        className={cell}
        placeholder={hint.weightKg ? String(liftIn(hint.weightKg, unit)) : ""}
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={commit}
      />
      <input
        aria-label={`Set ${set.set_number} reps`}
        inputMode="numeric"
        className={cell}
        placeholder={hint.reps ? String(hint.reps) : ""}
        value={reps}
        onChange={(e) => setReps(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && toggle()}
      />
      <button
        type="button"
        role="checkbox"
        aria-checked={set.done}
        aria-label={`Set ${set.set_number} done`}
        onClick={toggle}
        className={cn(
          "grid h-9 w-full place-items-center rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-11",
          set.done ? "border-gold bg-gold text-black" : "border-line-strong text-ink-4 hover:text-ink-2",
        )}
      >
        <Check className="size-4" strokeWidth={2.4} />
      </button>
    </>
  );
}

function AddExercise({ used, taken, onAdd }: { used: string[]; taken: string[]; onAdd: (name: string) => void }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const takenKeys = new Set(taken.map(key));
  const options = suggestExercises(text, used, 12).filter((n) => !takenKeys.has(key(n))).slice(0, 6);
  const exact = options.some((o) => key(o) === key(text));
  const pick = (name: string) => {
    onAdd(name);
    setText("");
    setOpen(false);
  };
  return (
    <div className="px-4 pt-4 pb-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) pick(options.find((o) => key(o) === key(text)) ?? text);
        }}
        className="flex gap-2"
      >
        <input
          aria-label="Add an exercise"
          placeholder="Add an exercise"
          className={inputClass}
          value={text}
          maxLength={80}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
        />
        <button type="submit" disabled={!text.trim()} className={cn(quietButton, "shrink-0 px-3")} aria-label="Add">
          <Plus className="size-4" strokeWidth={1.9} />
        </button>
      </form>
      {open && (options.length > 0 || (text.trim() && !exact)) && (
        <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Exercises">
          {options.map((o) => (
            <li key={o}>
              <button type="button" onClick={() => pick(o)} className={cn(chipButton, "border-line-strong text-ink-2 hover:text-ink")}>
                {o}
              </button>
            </li>
          ))}
          {text.trim() && !exact && (
            <li>
              <button type="button" onClick={() => pick(text)} className={cn(chipButton, "border-gold-line text-gold")}>
                <Plus className="size-3.5" strokeWidth={1.9} />“{text.trim()}”
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function Notes({ workout }: { workout: Workout }) {
  const update = useUpdateWorkout();
  const [notes, setNotes] = useState(workout.notes ?? "");
  return (
    <textarea
      aria-label="Notes"
      placeholder="Notes: how it felt, what to change next time"
      className={cn(inputClass, "h-auto min-h-[64px] resize-y py-2 leading-snug pointer-coarse:h-auto")}
      maxLength={2000}
      value={notes}
      onChange={(e) => setNotes(e.target.value)}
      onBlur={() => {
        const clean = notes.trim() || null;
        if (clean !== (workout.notes ?? null)) update.mutate({ workout, patch: { notes: clean } });
      }}
    />
  );
}
