"use client";

import {
  AlarmClockCheck,
  Award,
  BicepsFlexed,
  Brain,
  CalendarCheck,
  Check,
  ChevronsUp,
  Crown,
  Dumbbell,
  Flag,
  Flame,
  Gem,
  Hourglass,
  Layers,
  Lightbulb,
  Moon,
  Repeat,
  Spade,
  SquareCheckBig,
  Star,
  Target,
  type LucideIcon,
} from "lucide-react";
import { MasteryBar } from "@/components/common/sheet";
import { progressText, type ChallengeState } from "@/lib/domain/xp";
import { cn } from "@/lib/utils";

// Pieces of Campus XP used on its page and on Today.

export const xpNumber = (v: number) => Math.round(v).toLocaleString("en-US");

/** Each badge's mark. Gold once earned, grey until then. */
export const BADGE_ICON: Record<string, LucideIcon> = {
  "first-done": SquareCheckBig,
  "on-time-25": AlarmClockCheck,
  "done-100": Award,
  "first-deck": Layers,
  "cards-100": Spade,
  "cards-1000": Brain,
  "quiz-100": Lightbulb,
  "focus-600": Hourglass,
  "study-7": Flame,
  "study-30": CalendarCheck,
  "habit-30": Repeat,
  "first-workout": Dumbbell,
  "workouts-25": BicepsFlexed,
  "first-record": ChevronsUp,
  "sleep-7": Moon,
  "goal-1": Flag,
  "challenge-1": Target,
  sweep: Crown,
  "level-5": Star,
  "level-10": Gem,
};

/** This week's three challenges, each with how far it has got. Compact on Today: no hints. */
export function ChallengeList({ challenges, compact = false }: { challenges: ChallengeState[]; compact?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {challenges.map((c) => {
        const done = Boolean(c.doneOn);
        return (
          <li key={c.challenge.key} className="px-3.5 py-2.5" data-challenge={c.challenge.measure} data-done={done || undefined}>
            <div className="flex items-baseline gap-2 text-[13.5px] pointer-coarse:text-[14.5px]">
              <span className={cn("min-w-0 flex-1", compact && "truncate", done ? "text-ink-2" : "text-ink")}>{c.challenge.title}</span>
              {done ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-gold pointer-coarse:text-[12.5px]">
                  <Check className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                  Done, +50 XP
                </span>
              ) : (
                <span className="shrink-0 text-[12px] text-ink-3 tabular pointer-coarse:text-[13px]">{progressText(c)}</span>
              )}
            </div>
            <MasteryBar value={Math.min(1, c.value / c.challenge.target)} className="mt-1.5" />
            {!compact && !done && <p className="mt-1.5 text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{c.challenge.hint}</p>}
          </li>
        );
      })}
    </ul>
  );
}
