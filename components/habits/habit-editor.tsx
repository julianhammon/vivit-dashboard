"use client";

import { useState } from "react";
import { Trash2, X } from "lucide-react";
import { FieldLabel, FormError, inputClass } from "@/components/common/field";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAddHabit, useHabits, useRemoveHabit, useUpdateHabit } from "@/lib/data/habits";
import type { Habit } from "@/lib/data/types";
import { DAY_LETTERS, DAY_NAMES, EVERY_DAY, WEEKDAYS, WEEKENDS } from "@/lib/domain/habits";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const PRESETS = [
  { days: EVERY_DAY, label: "Every day" },
  { days: WEEKDAYS, label: "Weekdays" },
  { days: WEEKENDS, label: "Weekends" },
];

/** Adding or changing a habit: its name and the days it is due. */
export function HabitEditor() {
  const habit = useUI((s) => s.habit);
  const closeHabit = useUI((s) => s.closeHabit);
  const habits = useHabits();
  const existing = habit.id ? habits.data?.find((h) => h.id === habit.id) : undefined;
  return (
    <Dialog open={habit.open} onOpenChange={(open) => !open && closeHabit()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "gap-0 overflow-hidden bg-side p-0 ring-line md:max-w-[440px]",
          "max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0",
          "max-md:rounded-t-2xl max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)]",
        )}
      >
        <DialogTitle className="sr-only">{existing ? "Edit habit" : "New habit"}</DialogTitle>
        <DialogDescription className="sr-only">A name, and the days it is due.</DialogDescription>
        {habit.nonce > 0 && (
          <HabitForm key={habit.nonce} existing={existing} count={habits.data?.length ?? 0} onDone={closeHabit} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function HabitForm({ existing, count, onDone }: { existing: Habit | undefined; count: number; onDone: () => void }) {
  const add = useAddHabit();
  const update = useUpdateHabit();
  const remove = useRemoveHabit();
  const [name, setName] = useState(existing?.name ?? "");
  const [days, setDays] = useState(existing?.days ?? EVERY_DAY);
  const [error, setError] = useState<string | null>(null);

  function save() {
    const clean = name.trim();
    if (!clean) {
      setError("Give it a name.");
      return;
    }
    if (existing) update.mutate({ habit: existing, patch: { name: clean.slice(0, 80), days } });
    else add.mutate({ id: crypto.randomUUID(), name: clean.slice(0, 80), days, position: count });
    onDone();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <header className="flex h-12 items-center border-b border-line pr-1.5 pl-4">
        <span className="font-display text-[19px] leading-none font-medium">{existing ? "Edit habit" : "New habit"}</span>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close"
          className="ml-auto grid size-9 place-items-center rounded-full text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-11"
        >
          <X className="size-[18px]" strokeWidth={1.7} />
        </button>
      </header>
      <div className="space-y-4 px-4 pt-4 pb-5">
        <input
          aria-label="Habit name"
          className={cn(inputClass, "h-12 text-[16px]")}
          placeholder="Read 20 minutes"
          autoFocus
          maxLength={80}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        <div>
          <FieldLabel>Due on</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.days}
                type="button"
                onClick={() => setDays(p.days)}
                aria-pressed={days === p.days}
                className={cn(chip, days === p.days ? "border-gold bg-gold-soft text-gold" : "border-line-strong text-ink-2 hover:text-ink")}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Days of the week" className="mt-2.5 flex gap-1.5">
            {DAY_LETTERS.map((letter, i) => {
              const on = (days & (1 << i)) !== 0;
              return (
                <button
                  key={DAY_NAMES[i]}
                  type="button"
                  aria-label={DAY_NAMES[i]}
                  aria-pressed={on}
                  onClick={() => {
                    const next = days ^ (1 << i);
                    if (next !== 0) setDays(next);
                  }}
                  className={cn(
                    "grid size-9 place-items-center rounded-full border text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-10",
                    on ? "border-gold bg-gold text-black" : "border-line-strong text-ink-3 hover:text-ink",
                  )}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
        <FormError>{error}</FormError>
      </div>
      <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
        {existing && (
          <button
            type="button"
            onClick={() => {
              remove(existing);
              onDone();
            }}
            aria-label="Delete habit"
            className="grid size-10 place-items-center rounded-md text-ink-3 outline-none hover:bg-destructive/10 hover:text-[#ff8a8e] focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-12"
          >
            <Trash2 className="size-[18px]" strokeWidth={1.7} />
          </button>
        )}
        <button
          type="submit"
          disabled={!name.trim()}
          className="ml-auto h-10 min-w-24 rounded-md bg-gold px-5 text-[14px] font-medium text-black outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50 pointer-coarse:h-12 pointer-coarse:text-[15px]"
        >
          {existing ? "Save" : "Add"}
        </button>
      </footer>
    </form>
  );
}

const chip =
  "h-8 rounded-full border px-3 text-[12.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:px-3.5 pointer-coarse:text-[14px]";
