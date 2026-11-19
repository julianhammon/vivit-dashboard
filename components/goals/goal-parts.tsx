"use client";

import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { inputClass } from "@/components/common/field";
import { MasteryBar, chipButton, quietButton } from "@/components/common/sheet";
import { useAddSteps, useUpdateGoal, useUpdateStep } from "@/lib/data/goals";
import { now as stamp } from "@/lib/data/db";
import type { GoalStep } from "@/lib/data/types";
import { formatShortDate } from "@/lib/dates";
import { fromISODate } from "@/lib/domain/local-date";
import { goalValue } from "@/lib/domain/goals";
import { PACE_TEXT, type GoalData, type GoalStats } from "@/lib/goals/use-goals";
import { cn } from "@/lib/utils";

/** Goals marked reached in this visit, across screens, so none is announced twice. */
const marked = new Set<string>();

/** Marks goals reached the moment their progress gets there, once each. */
export function useMarkReached(data: GoalData) {
  const update = useUpdateGoal();
  useEffect(() => {
    if (!data.ready) return;
    for (const g of data.going) {
      // Not there (any more): a step unticked after reaching it can be reached again.
      if (!g.progress.done) {
        marked.delete(g.goal.id);
        continue;
      }
      if (marked.has(g.goal.id)) continue;
      marked.add(g.goal.id);
      update.mutate({ goal: g.goal, patch: { achieved_at: stamp() } });
      toast.success(`Goal reached: ${g.goal.title}`);
    }
  });
}

/** One line on where a goal stands. */
export function goalLine(s: GoalStats): string {
  const g = s.goal;
  if (g.measure === "steps") return `${s.progress.current ?? 0} of ${s.steps.length} ${s.steps.length === 1 ? "step" : "steps"} done`;
  const target = goalValue(g, g.target_value, s.unit);
  if (g.measure === "money") return `${goalValue(g, s.progress.current ?? 0, s.unit)} of ${target} saved`;
  if (g.measure === "lift") {
    const lift = g.exercise ?? "Lift";
    return s.progress.current === null ? `${lift}: none logged yet, aiming for ${target}` : `${lift}: best ${goalValue(g, s.progress.current, s.unit)} of ${target}`;
  }
  const plain = s.progress.current === null ? "—" : (Math.round(s.progress.current * 100) / 100).toLocaleString("en-US");
  return `${plain} of ${target}`;
}

export function deadlineText(s: GoalStats): string {
  if (!s.goal.deadline || s.daysLeft === null) return "No deadline";
  const date = formatShortDate(fromISODate(s.goal.deadline));
  if (s.daysLeft > 1) return `${s.daysLeft} days left · ${date}`;
  if (s.daysLeft === 1) return `1 day left · ${date}`;
  if (s.daysLeft === 0) return "Due today";
  return `Deadline was ${date}`;
}

export function PaceTag({ s }: { s: GoalStats }) {
  if (s.progress.done) return <span className="shrink-0 rounded-full bg-gold px-1.5 py-0.5 text-[10px] leading-tight font-bold text-black">Reached</span>;
  if (!s.pace) return null;
  return (
    // Gold means act here: a goal falling behind. On track or ahead stays quiet.
    <span className={cn("shrink-0 text-[11.5px]", s.pace === "behind" ? "font-semibold text-gold" : "font-medium text-ink-3")} data-pace={s.pace}>
      {PACE_TEXT[s.pace]}
    </span>
  );
}

export function GoalBar({ s, className }: { s: GoalStats; className?: string }) {
  return <MasteryBar value={s.progress.fraction} className={className} />;
}

/**
 * For a goal kept up to date by hand: "+1" and a box to set the number, or
 * for money, "+$10" and a box for an amount to add (a minus takes some out).
 */
export function NumberUpdate({ s }: { s: GoalStats }) {
  const update = useUpdateGoal();
  const [value, setValue] = useState("");
  const money = s.goal.measure === "money";
  const current = Number(s.goal.current_value ?? s.goal.start_value ?? 0);
  const save = (n: number) => update.mutate({ goal: s.goal, patch: { current_value: Math.round(n * 100) / 100 } });
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(value.replace(/[$,]/g, ""));
        if (!value.trim() || !Number.isFinite(n) || Math.abs(n) > 1e9) return;
        save(money ? current + n : n);
        setValue("");
      }}
    >
      <button
        type="button"
        onClick={() => save(current + (money ? 10 : 1))}
        className={cn(chipButton, "border-gold-line text-gold")}
        aria-label={money ? `Add $10 to ${s.goal.title}` : `Add one to ${s.goal.title}`}
      >
        {money ? "+$10" : "+1"}
      </button>
      <input
        aria-label={money ? `Amount to add to ${s.goal.title}` : `New value for ${s.goal.title}`}
        inputMode="decimal"
        placeholder={money ? "Amount" : "New number"}
        className={cn(inputClass, "h-8 w-28 pointer-coarse:h-10")}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" disabled={!value.trim()} className={cn(quietButton, "h-8 px-3 pointer-coarse:h-10")}>
        {money ? "Add" : "Update"}
      </button>
    </form>
  );
}

/** A goal's steps, ticked off one by one, and a box to add another. */
export function StepList({ s }: { s: GoalStats }) {
  const updateStep = useUpdateStep();
  const addSteps = useAddSteps();
  const updateGoal = useUpdateGoal();
  const [text, setText] = useState("");
  const toggle = (step: GoalStep) => {
    updateStep.mutate({ step, patch: { done_at: step.done_at ? null : stamp() } });
    // Unticking a step of a reached goal means it is not reached after all.
    if (step.done_at && s.goal.achieved_at) updateGoal.mutate({ goal: s.goal, patch: { achieved_at: null } });
  };
  return (
    <div>
      <ul className="space-y-0.5">
        {s.steps.map((step) => (
          <li key={step.id}>
            <button type="button" role="checkbox" aria-checked={Boolean(step.done_at)} onClick={() => toggle(step)} className="flex w-full items-center gap-2.5 rounded-md py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/50">
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] border", step.done_at ? "border-gold bg-gold text-black" : "border-line-strong")}>
                {step.done_at && <Check className="size-3.5" strokeWidth={2.6} />}
              </span>
              <span className={cn("min-w-0 flex-1 text-[13.5px] pointer-coarse:text-[14.5px]", step.done_at ? "text-ink-3 line-through" : "text-ink")}>{step.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-1.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const title = text.trim().slice(0, 200);
          if (!title) return;
          addSteps.mutate([{ id: crypto.randomUUID(), goal_id: s.goal.id, title, position: s.steps.length }]);
          if (s.goal.achieved_at) updateGoal.mutate({ goal: s.goal, patch: { achieved_at: null } });
          setText("");
        }}
      >
        <input aria-label={`Add a step to ${s.goal.title}`} placeholder="Add a step" maxLength={200} className={cn(inputClass, "h-8 pointer-coarse:h-10")} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" disabled={!text.trim()} className={cn(quietButton, "h-8 shrink-0 px-2.5 pointer-coarse:h-10")} aria-label="Add step">
          <Plus className="size-4" strokeWidth={1.9} />
        </button>
      </form>
    </div>
  );
}

