"use client";

import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowUp, BookOpen, ChevronRight, Clock, Layers, ListChecks, Sparkles, X } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { addMinutes, formatClock, formatDuration, roundUpMinutes } from "@/lib/dates";
import { viewForPath } from "@/lib/nav";
import { ITEMS } from "@/lib/sample";
import { soon } from "@/lib/soon";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const ASKS: { label: string; icon: LucideIcon }[] = [
  { label: "Break the History essay into steps", icon: ListChecks },
  { label: "Quiz me on Biology Unit 3", icon: BookOpen },
  { label: "Turn my notes into flashcards", icon: Layers },
];

/**
 * The assistant panel. In this milestone it is a preview: the layout is real,
 * the content is sample, and nothing is sent anywhere. It is rendered docked
 * on a desktop and in a drawer everywhere else (`roomy`).
 */
export function AssistantContent({ onClose, roomy = false }: { onClose: () => void; roomy?: boolean }) {
  const pathname = usePathname();
  const now = useNow();
  const view = viewForPath(pathname);

  const plan = ITEMS.filter((item) => item.dueInDays <= 0);
  const first = plan[0];
  const minutes = plan.reduce((sum, item) => sum + (item.estimateMin ?? 0), 0);
  const finish = now ? formatClock(roundUpMinutes(addMinutes(now, minutes + 10), 5)) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex shrink-0 items-center gap-2 border-b border-line pr-1.5 pl-3.5", roomy ? "h-[52px]" : "h-10")}>
        <Sparkles className="size-[15px] shrink-0 text-gold" strokeWidth={1.7} />
        <span className="font-display text-[17px] leading-none font-medium">Assistant</span>
        <span className="ml-auto truncate rounded-full border border-line-strong px-2.5 py-0.5 text-[11px] text-ink-3">
          Looking at: {view?.title ?? "VIVIT"}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close assistant"
          className="grid size-7 shrink-0 place-items-center rounded-sm text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:size-10"
        >
          <X className="size-[15px] pointer-coarse:size-5" strokeWidth={1.7} />
        </button>
      </div>

      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-3.5 p-3.5">
        <section className="rounded-lg border border-gold-line bg-gold/[0.045] px-3.5 pt-3 pb-3.5">
          <div className="label-caps text-gold">Suggested plan</div>
          <p className="mt-2 text-[13.5px] leading-[1.55] pointer-coarse:text-[15px]">
            Start with the {first.course} lab report. It is overdue and the shortest thing on your list. You would be
            finished {finish ? `by about ${finish}` : "in under two hours"}.
          </p>
          <ol className="mt-3 grid gap-[7px] border-t border-gold/15 pt-3 text-[12.5px] text-ink-2 pointer-coarse:text-[14px]">
            {plan.map((item, index) => (
              <li key={item.id} className="flex items-baseline gap-2.5">
                <b className="w-2.5 shrink-0 font-display text-[15px] leading-none font-medium text-gold">{index + 1}</b>
                <span className="truncate">{item.title}</span>
                <span className="ml-auto shrink-0 text-ink-3 tabular">{formatDuration(item.estimateMin ?? 0)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <ActionButton tone="gold" onClick={() => soon("The focus timer")}>
              <Clock />
              Start {first.estimateMin} min focus
            </ActionButton>
            <ActionButton onClick={() => soon("Reordering the plan")}>Reorder</ActionButton>
          </div>
        </section>

        <section>
          <div className="label-caps px-0.5 pb-1 text-ink-3">Ask for</div>
          <div className="flex flex-col">
            {ASKS.map((ask) => (
              <button
                key={ask.label}
                type="button"
                onClick={() => soon("The assistant")}
                className="flex h-[35px] items-center gap-2.5 border-b border-line px-0.5 text-left text-[13px] text-ink-2 outline-none hover:text-ink focus-visible:text-gold pointer-coarse:h-11 pointer-coarse:text-[15px]"
              >
                <ask.icon className="size-[15px] shrink-0 text-ink-3" strokeWidth={1.7} />
                <span className="truncate">{ask.label}</span>
                <ChevronRight className="ml-auto size-[15px] shrink-0 text-ink-4" strokeWidth={1.7} />
              </button>
            ))}
          </div>
        </section>

        <section className="mt-auto flex flex-col gap-2.5 pt-2">
          <div className="max-w-[88%] self-end rounded-[10px_10px_2px_10px] border border-line-strong bg-hover px-[11px] py-[7px] text-[13px] pointer-coarse:text-[15px]">
            How should I split up the essay?
          </div>
          <div className="text-[13px] leading-[1.55] pointer-coarse:text-[15px]">
            Three sittings: outline tonight (20 min), body paragraphs tomorrow (60 min), revise the morning it is due
            (40 min). Want these on your calendar?
            <div className="mt-2.5 flex gap-2">
              <ActionButton tone="gold-line" onClick={() => soon("Adding to the calendar")}>
                Add to calendar
              </ActionButton>
              <ActionButton tone="ghost" onClick={() => soon("The assistant")}>
                Not now
              </ActionButton>
            </div>
          </div>
        </section>
      </div>

      <div className="shrink-0 px-3.5 pb-3.5">
        <button
          type="button"
          onClick={() => soon("The assistant")}
          className="block w-full rounded-lg border border-line-strong bg-main px-3 pt-2.5 pb-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
        >
          <span className="block min-h-[34px] text-[13px] text-ink-3 pointer-coarse:text-[15px]">Ask about your work</span>
          <span className="flex items-center gap-2 text-[11px] text-ink-3">
            Preview. The assistant goes live in a later milestone.
            <span className="ml-auto grid size-[26px] shrink-0 place-items-center rounded-full bg-gold text-black">
              <ArrowUp className="size-[15px]" strokeWidth={2} />
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
