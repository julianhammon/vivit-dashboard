"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { FieldLabel, FormError, inputClass } from "@/components/common/field";
import { SheetHeader, chipButton, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Routine, RoutineExercise } from "@/lib/data/types";
import { useRemoveRoutine, useSaveRoutine } from "@/lib/data/workouts";
import type { WeightUnit } from "@/lib/domain/units";
import { EXERCISES, groupSets, liftIn, liftToKg, workoutName } from "@/lib/domain/workouts";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { useWorkoutData, type WorkoutData } from "@/lib/workouts/use-workouts";

/** Makes or changes a routine: a named list of exercises with sets, reps and, if wanted, a weight. */
export function RoutineEditor() {
  const panel = useUI((s) => s.routine);
  const close = useUI((s) => s.closeRoutine);
  return (
    <Dialog open={panel.open} onOpenChange={(open) => !open && close()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(false, true), "flex flex-col")}>
        <DialogTitle className="sr-only">Routine</DialogTitle>
        <DialogDescription className="sr-only">A list of exercises to start a workout from.</DialogDescription>
        {panel.nonce > 0 && <Body key={panel.nonce} id={panel.id} fromWorkout={panel.fromWorkout} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}

type Row = { key: string; exercise: string; sets: string; reps: string; weight: string };

function rowsFrom(exercises: RoutineExercise[], unit: WeightUnit): Row[] {
  return exercises.map((e) => ({ key: crypto.randomUUID(), exercise: e.exercise, sets: String(e.sets), reps: e.reps ? String(e.reps) : "", weight: e.weight_kg ? String(liftIn(e.weight_kg, unit)) : "" }));
}

/** A finished workout as a routine: each exercise with the sets done and the last set's reps and weight. */
function fromWorkout(data: WorkoutData, workoutId: string): { name: string; exercises: RoutineExercise[] } | null {
  const workout = data.newestFirst.find((w) => w.id === workoutId);
  if (!workout) return null;
  const done = (data.setsByWorkout.get(workoutId) ?? []).filter((s) => s.done);
  return {
    name: workoutName(workout),
    exercises: groupSets(done).map((g) => ({ exercise: g.exercise, sets: g.sets.length, reps: g.sets.at(-1)?.reps ?? null, weight_kg: g.sets.at(-1)?.weight_kg ?? null })),
  };
}

const blank = (): Row => ({ key: crypto.randomUUID(), exercise: "", sets: "3", reps: "10", weight: "" });

function Body({ id, fromWorkout: workoutId, onClose }: { id: string | null; fromWorkout: string | null; onClose: () => void }) {
  const now = useNow();
  const data = useWorkoutData(now);
  if (!data.ready) {
    return (
      <>
        <SheetHeader title="Routine" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">Loading…</p>
      </>
    );
  }
  const routine = id ? data.routines.find((r) => r.id === id) : undefined;
  if (id && !routine) {
    return (
      <>
        <SheetHeader title="Routine" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">That routine is not here any more.</p>
      </>
    );
  }
  const copied = workoutId ? fromWorkout(data, workoutId) : null;
  return <Form routine={routine ?? null} start={routine ? { name: routine.name, exercises: routine.exercises } : copied} unit={data.unit} onClose={onClose} />;
}

function Form({ routine, start, unit, onClose }: { routine: Routine | null; start: { name: string; exercises: RoutineExercise[] } | null; unit: WeightUnit; onClose: () => void }) {
  const save = useSaveRoutine();
  const remove = useRemoveRoutine();
  const [name, setName] = useState(start?.name ?? "");
  const [rows, setRows] = useState<Row[]>(start?.exercises.length ? rowsFrom(start.exercises, unit) : [blank()]);
  const [error, setError] = useState<string | null>(null);

  const edit = (k: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === k ? { ...r, ...patch } : r)));

  function submit() {
    const exercises: RoutineExercise[] = [];
    for (const r of rows) {
      if (!r.exercise.trim()) continue;
      const sets = Math.round(Number(r.sets));
      const reps = r.reps.trim() ? Math.round(Number(r.reps)) : null;
      const weight = r.weight.trim() ? Number(r.weight.replace(",", ".")) : null;
      if (!Number.isFinite(sets) || sets < 1 || sets > 10) return setError(`Sets for ${r.exercise.trim()} should be 1 to 10.`);
      if (reps !== null && (!Number.isFinite(reps) || reps < 1 || reps > 1000)) return setError(`Reps for ${r.exercise.trim()} should be a number.`);
      if (weight !== null && (!Number.isFinite(weight) || weight <= 0 || weight >= 2000)) return setError(`The weight for ${r.exercise.trim()} should be a number.`);
      exercises.push({ exercise: r.exercise.trim().slice(0, 80), sets, reps, weight_kg: weight === null ? null : Math.round(liftToKg(weight, unit) * 100) / 100 });
    }
    if (!name.trim()) return setError("Give the routine a name, like “Push day”.");
    if (exercises.length === 0) return setError("Add at least one exercise.");
    save.mutate({ id: routine?.id ?? crypto.randomUUID(), name: name.trim().slice(0, 80), exercises });
    onClose();
  }

  const small = cn(inputClass, "px-1.5 text-center tabular");
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <SheetHeader title={routine ? "Routine" : "New routine"} onClose={onClose} />
      <div className="scroll-y min-h-0 flex-1 space-y-4 px-4 pt-4 pb-5">
        <div>
          <FieldLabel htmlFor="routine-name">Name</FieldLabel>
          <input id="routine-name" className={inputClass} placeholder="Push day" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <div className="mb-1.5 grid grid-cols-[minmax(0,1fr)_52px_56px_68px_32px] gap-2 text-[11.5px] text-ink-3">
            <span>Exercise</span>
            <span className="text-center">Sets</span>
            <span className="text-center">Reps</span>
            <span className="text-center">{unit}</span>
            <span />
          </div>
          <datalist id="routine-exercises">
            {EXERCISES.map((e) => (
              <option key={e} value={e} />
            ))}
          </datalist>
          <ul className="space-y-2">
            {rows.map((r, i) => (
              <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_52px_56px_68px_32px] items-center gap-2">
                <input aria-label={`Exercise ${i + 1}`} list="routine-exercises" className={inputClass} placeholder="Bench press" maxLength={80} value={r.exercise} onChange={(e) => edit(r.key, { exercise: e.target.value })} />
                <input aria-label={`Exercise ${i + 1} sets`} inputMode="numeric" className={small} value={r.sets} onChange={(e) => edit(r.key, { sets: e.target.value })} />
                <input aria-label={`Exercise ${i + 1} reps`} inputMode="numeric" className={small} value={r.reps} onChange={(e) => edit(r.key, { reps: e.target.value })} />
                <input aria-label={`Exercise ${i + 1} weight`} inputMode="decimal" className={small} placeholder="—" value={r.weight} onChange={(e) => edit(r.key, { weight: e.target.value })} />
                <button
                  type="button"
                  aria-label={`Remove exercise ${i + 1}`}
                  onClick={() => setRows((all) => (all.length > 1 ? all.filter((x) => x.key !== r.key) : [blank()]))}
                  className="grid size-8 place-items-center rounded-md text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50"
                >
                  <X className="size-4" strokeWidth={1.7} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setRows((all) => [...all, blank()])} className={cn(chipButton, "mt-2.5 border-line-strong text-ink-2 hover:text-ink")}>
            <Plus className="size-3.5" strokeWidth={1.9} />
            Add exercise
          </button>
          <p className="mt-2 text-[12px] text-ink-3">Leave the weight empty to start from what you lifted last time.</p>
        </div>
        <FormError>{error}</FormError>
      </div>
      <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
        {routine && (
          <button
            type="button"
            className={quietButton}
            onClick={() => {
              remove(routine);
              onClose();
            }}
          >
            Remove
          </button>
        )}
        <button type="submit" className={cn(primaryButton, "ml-auto")}>
          Save routine
        </button>
      </footer>
    </form>
  );
}
