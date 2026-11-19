"use client";

import { useState } from "react";
import { ChoiceChips, FieldLabel, FormError, inputClass } from "@/components/common/field";
import { SheetHeader, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAddGoal, useAddSteps, useRemoveGoal, useUpdateGoal, type GoalPatch } from "@/lib/data/goals";
import type { Goal, GoalMeasure } from "@/lib/data/types";
import type { WeightUnit } from "@/lib/domain/units";
import { EXERCISES, liftIn, liftToKg } from "@/lib/domain/workouts";
import { useGoalData, type GoalData } from "@/lib/goals/use-goals";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** Adds a long-term goal, or changes or removes one. */
export function GoalEditor() {
  const panel = useUI((s) => s.goal);
  const close = useUI((s) => s.closeGoal);
  return (
    <Dialog open={panel.open} onOpenChange={(open) => !open && close()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(), "flex flex-col")}>
        <DialogTitle className="sr-only">Goal</DialogTitle>
        <DialogDescription className="sr-only">A long-term goal with a target and a deadline.</DialogDescription>
        {panel.nonce > 0 && <Body key={panel.nonce} id={panel.id} preset={panel.measure} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ id, preset, onClose }: { id: string | null; preset: GoalMeasure | null; onClose: () => void }) {
  const now = useNow();
  const data = useGoalData(now);
  if (!data.ready) {
    return (
      <>
        <SheetHeader title="Goal" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">Loading…</p>
      </>
    );
  }
  const goal = id ? data.all.find((g) => g.goal.id === id)?.goal : undefined;
  if (id && !goal) {
    return (
      <>
        <SheetHeader title="Goal" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">That goal is not here any more.</p>
      </>
    );
  }
  return <Form goal={goal ?? null} preset={preset} data={data} onClose={onClose} />;
}

// Body weight is left out: the school's plan has no weigh-ins.
const MEASURES: { value: GoalMeasure; label: string }[] = [
  { value: "number", label: "A number" },
  { value: "money", label: "Saving" },
  { value: "steps", label: "Steps" },
  { value: "lift", label: "A lift" },
];

const PLACEHOLDER: Record<GoalMeasure, string> = {
  number: "Read 20 books",
  money: "Save for a laptop",
  steps: "Apply to colleges",
  lift: "Bench 185",
  weight: "Read 20 books",
};

function parsed(text: string): number | null {
  const n = Number(text.replace(/[$,]/g, "").trim());
  if (!text.trim() || !Number.isFinite(n) || Math.abs(n) > 1e9) return null;
  return Math.round(n * 100) / 100;
}

/** A stored value as the student types it: a lift in their unit, anything else as it is. */
function shown(measure: GoalMeasure, value: number | null, unit: WeightUnit): string {
  if (value === null) return "";
  return measure === "lift" ? String(liftIn(Number(value), unit)) : String(value);
}

/** What the student typed, as stored: a lift in kilograms, anything else as it is. */
function stored(measure: GoalMeasure, text: string, unit: WeightUnit): number | null {
  const n = parsed(text);
  if (n === null) return null;
  return measure === "lift" ? Math.round(liftToKg(n, unit) * 100) / 100 : n;
}

function Form({ goal, preset, data, onClose }: { goal: Goal | null; preset: GoalMeasure | null; data: GoalData; onClose: () => void }) {
  const add = useAddGoal();
  const addSteps = useAddSteps();
  const update = useUpdateGoal();
  const remove = useRemoveGoal();
  const unit = data.unit;
  const first: GoalMeasure = goal ? (goal.measure === "weight" ? "number" : goal.measure) : (preset ?? "number");
  const [title, setTitle] = useState(goal?.title ?? "");
  const [measure, setMeasure] = useState<GoalMeasure>(first);
  const [exercise, setExercise] = useState(goal?.exercise ?? "");
  const [numberUnit, setNumberUnit] = useState(goal?.unit ?? "");
  const [start, setStart] = useState(goal ? shown(goal.measure, goal.start_value, unit) : first === "number" ? "0" : "");
  const [target, setTarget] = useState(goal ? shown(goal.measure, goal.target_value, unit) : "");
  const [current, setCurrent] = useState(goal ? shown(goal.measure, goal.current_value, unit) : "");
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [note, setNote] = useState(goal?.note ?? "");
  const [steps, setSteps] = useState("");
  const [error, setError] = useState<string | null>(null);

  const bestNow = (name: string) => {
    const best = name.trim() ? data.ctx.liftKg(name) : null;
    return best === null ? "" : String(liftIn(best, unit));
  };

  // A new goal's starting point follows what it measures.
  function chooseMeasure(next: GoalMeasure) {
    setMeasure(next);
    setError(null);
    if (goal) return;
    if (next === "lift") setStart(bestNow(exercise));
    else setStart(next === "number" ? "0" : "");
  }

  function submit() {
    const clean = title.trim().slice(0, 120);
    if (!clean) return setError("Give the goal a name, like “Read 20 books” or “Apply to colleges”.");
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return setError("Pick a deadline from the calendar, or leave it empty.");
    const t = stored(measure, target, unit);
    let s = stored(measure, start, unit);
    let c = measure === "number" || measure === "money" ? stored(measure, current, unit) : null;
    if (measure === "lift" && !exercise.trim()) return setError("Say which lift, like Bench press.");
    if (measure === "number" && t === null) return setError("Set the number to reach.");
    if (measure === "money" && (t === null || t <= 0)) return setError("Set how much you are saving up.");
    if (measure === "lift" && (t === null || t <= 0)) return setError(`Set the weight to lift, in ${unit}.`);
    if (measure === "lift" && s === null) s = data.ctx.liftKg(exercise) ?? 0;
    if (measure === "number") {
      s = s ?? 0;
      c = c ?? s;
    }
    if (measure === "money") {
      // Savings count up from nothing: the amount saved is the progress.
      s = 0;
      c = c ?? 0;
    }
    const lines = steps
      .split("\n")
      .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter(Boolean)
      .slice(0, 30);
    if (!goal && measure === "steps" && lines.length === 0) return setError("Write the steps, one on each line.");
    const fields = {
      title: clean,
      measure,
      exercise: measure === "lift" ? exercise.trim().slice(0, 80) : null,
      unit: measure === "number" ? numberUnit.trim().slice(0, 24) || null : null,
      start_value: measure === "steps" ? null : s,
      target_value: measure === "steps" ? null : t,
      current_value: measure === "number" || measure === "money" ? c : null,
      deadline: deadline || null,
      note: note.trim().slice(0, 500) || null,
    };
    if (goal) {
      const patch: GoalPatch = { ...fields };
      // A changed target may mean it is not reached any more, or is now; the goals section works that out again.
      if (goal.achieved_at && (fields.target_value !== goal.target_value || fields.measure !== goal.measure)) patch.achieved_at = null;
      update.mutate({ goal, patch });
    } else {
      const id = crypto.randomUUID();
      add.mutate({ id, ...fields });
      if (measure === "steps") addSteps.mutate(lines.map((line, i) => ({ id: crypto.randomUUID(), goal_id: id, title: line.slice(0, 200), position: i })));
    }
    onClose();
  }

  const valueLabel = numberUnit.trim() || "number";
  const exerciseNames = [...data.used, ...EXERCISES.filter((e) => !data.used.some((u) => u.toLowerCase() === e.toLowerCase()))];
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <SheetHeader title={goal ? "Goal" : measure === "money" ? "New savings goal" : measure === "steps" ? "New project" : "New goal"} onClose={onClose} />
      <div className="scroll-y min-h-0 flex-1 space-y-4 px-4 pt-4 pb-5">
        <div>
          <FieldLabel htmlFor="goal-title">Goal</FieldLabel>
          <input id="goal-title" className={inputClass} placeholder={PLACEHOLDER[measure]} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <FieldLabel>Measured by</FieldLabel>
          <ChoiceChips label="Measured by" options={MEASURES} value={measure} onChange={(v) => v && chooseMeasure(v)} />
        </div>

        {measure === "number" && (
          <>
            <div>
              <FieldLabel htmlFor="goal-unit" hint="Like books, hours, miles">
                Counted in
              </FieldLabel>
              <input id="goal-unit" className={inputClass} placeholder="books" maxLength={24} value={numberUnit} onChange={(e) => setNumberUnit(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <FieldLabel htmlFor="goal-start">Starting at</FieldLabel>
                <input id="goal-start" inputMode="decimal" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="goal-current">Now</FieldLabel>
                <input id="goal-current" inputMode="decimal" className={inputClass} placeholder={start || "0"} value={current} onChange={(e) => setCurrent(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="goal-target">Target ({valueLabel})</FieldLabel>
                <input id="goal-target" inputMode="decimal" className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)} />
              </div>
            </div>
          </>
        )}

        {measure === "money" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="goal-current">Saved so far ($)</FieldLabel>
                <input id="goal-current" inputMode="decimal" className={inputClass} placeholder="0" value={current} onChange={(e) => setCurrent(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="goal-target">Target ($)</FieldLabel>
                <input id="goal-target" inputMode="decimal" className={inputClass} placeholder="500" value={target} onChange={(e) => setTarget(e.target.value)} />
              </div>
            </div>
            <p className="text-[12.5px] text-ink-3">Add to it whenever you put money aside. Each amount is charted on Level Up.</p>
          </>
        )}

        {measure === "lift" && (
          <>
            <div>
              <FieldLabel htmlFor="goal-exercise">Lift</FieldLabel>
              <input
                id="goal-exercise"
                list="goal-exercises"
                className={inputClass}
                placeholder="Bench press"
                maxLength={80}
                value={exercise}
                onChange={(e) => {
                  setExercise(e.target.value);
                  if (!goal) setStart(bestNow(e.target.value));
                }}
              />
              <datalist id="goal-exercises">
                {exerciseNames.map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="goal-start">Best now ({unit})</FieldLabel>
                <input id="goal-start" inputMode="decimal" className={inputClass} placeholder="0" value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="goal-target">Target ({unit})</FieldLabel>
                <input id="goal-target" inputMode="decimal" className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)} />
              </div>
            </div>
            <p className="text-[12.5px] text-ink-3">It follows your workouts: the heaviest set of this lift you tick off counts.</p>
          </>
        )}

        {measure === "steps" &&
          (goal ? (
            <p className="text-[12.5px] text-ink-3">Add, tick and untick steps on the goal itself.</p>
          ) : (
            <div>
              <FieldLabel htmlFor="goal-steps" hint="One on each line">
                Steps
              </FieldLabel>
              <textarea
                id="goal-steps"
                rows={5}
                className={cn(inputClass, "h-auto resize-y py-2 leading-snug pointer-coarse:h-auto")}
                placeholder={"Pick 5 colleges\nAsk for 2 recommendation letters\nWrite the essay"}
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
              />
            </div>
          ))}

        <div>
          <FieldLabel htmlFor="goal-deadline" hint="Optional">
            Deadline
          </FieldLabel>
          <input id="goal-deadline" type="date" className={inputClass} value={deadline} min={goal ? undefined : data.today} onChange={(e) => setDeadline(e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="goal-note" hint="Optional">
            Why it matters
          </FieldLabel>
          <textarea id="goal-note" rows={2} maxLength={500} className={cn(inputClass, "h-auto resize-y py-2 leading-snug pointer-coarse:h-auto")} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <FormError>{error}</FormError>
      </div>
      <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
        {goal && (
          <button
            type="button"
            className={quietButton}
            onClick={() => {
              remove(goal);
              onClose();
            }}
          >
            Remove
          </button>
        )}
        <button type="submit" className={cn(primaryButton, "ml-auto")}>
          {goal ? "Save" : "Add goal"}
        </button>
      </footer>
    </form>
  );
}
