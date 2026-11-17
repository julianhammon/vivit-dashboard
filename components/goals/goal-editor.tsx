"use client";

import { useState } from "react";
import { ChoiceChips, FieldLabel, FormError, inputClass } from "@/components/common/field";
import { SheetHeader, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAddGoal, useAddSteps, useRemoveGoal, useUpdateGoal, type GoalPatch } from "@/lib/data/goals";
import type { Goal, GoalMeasure } from "@/lib/data/types";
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
        {panel.nonce > 0 && <Body key={panel.nonce} id={panel.id} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ id, onClose }: { id: string | null; onClose: () => void }) {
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
  return <Form goal={goal ?? null} data={data} onClose={onClose} />;
}

// Body weight and a lift arrive with Level Up (Milestone 7).
const MEASURES: { value: GoalMeasure; label: string }[] = [
  { value: "number", label: "A number" },
  { value: "steps", label: "Steps" },
];

const shown = (value: number | null) => (value === null ? "" : String(value));

function parsed(text: string): number | null {
  const n = Number(text.replace(/,/g, "").trim());
  if (!text.trim() || !Number.isFinite(n) || Math.abs(n) > 1e9) return null;
  return Math.round(n * 100) / 100;
}

function Form({ goal, data, onClose }: { goal: Goal | null; data: GoalData; onClose: () => void }) {
  const add = useAddGoal();
  const addSteps = useAddSteps();
  const update = useUpdateGoal();
  const remove = useRemoveGoal();
  const [title, setTitle] = useState(goal?.title ?? "");
  const [measure, setMeasure] = useState<GoalMeasure>(goal?.measure === "steps" ? "steps" : "number");
  const [numberUnit, setNumberUnit] = useState(goal?.unit ?? "");
  const [start, setStart] = useState(goal ? shown(goal.start_value) : "0");
  const [target, setTarget] = useState(goal ? shown(goal.target_value) : "");
  const [current, setCurrent] = useState(goal ? shown(goal.current_value) : "");
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [note, setNote] = useState(goal?.note ?? "");
  const [steps, setSteps] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const clean = title.trim().slice(0, 120);
    if (!clean) return setError("Give the goal a name, like “Read 20 books” or “Apply to colleges”.");
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return setError("Pick a deadline from the calendar, or leave it empty.");
    const t = parsed(target);
    if (measure === "number" && t === null) return setError("Set the number to reach.");
    const s = parsed(start) ?? 0;
    const c = parsed(current) ?? s;
    const lines = steps
      .split("\n")
      .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter(Boolean)
      .slice(0, 30);
    if (!goal && measure === "steps" && lines.length === 0) return setError("Write the steps, one on each line.");
    const fields = {
      title: clean,
      measure,
      exercise: null,
      unit: measure === "number" ? numberUnit.trim().slice(0, 24) || null : null,
      start_value: measure === "number" ? s : null,
      target_value: measure === "number" ? t : null,
      current_value: measure === "number" ? c : null,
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
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <SheetHeader title={goal ? "Goal" : "New goal"} onClose={onClose} />
      <div className="scroll-y min-h-0 flex-1 space-y-4 px-4 pt-4 pb-5">
        <div>
          <FieldLabel htmlFor="goal-title">Goal</FieldLabel>
          <input id="goal-title" className={inputClass} placeholder="Read 20 books" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <FieldLabel>Measured by</FieldLabel>
          <ChoiceChips label="Measured by" options={MEASURES} value={measure} onChange={(v) => v && setMeasure(v)} />
        </div>

        {measure === "number" ? (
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
        ) : goal ? (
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
        )}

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
