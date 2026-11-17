"use client";

import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowUp, BookOpen, CalendarDays, ChevronRight, Clock, ListChecks, Sparkles, X } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { useAssignments } from "@/lib/data/assignments";
import { addMinutes, formatClock, formatDuration, roundUpMinutes } from "@/lib/dates";
import { DEFAULT_ESTIMATE_MIN, attention, suggestedOrder } from "@/lib/domain/attention";
import { viewForPath } from "@/lib/nav";
import { soon } from "@/lib/soon";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const ASKS: { label: string; icon: LucideIcon }[] = [
  { label: "Break my next assignment into steps", icon: ListChecks },
  { label: "Quiz me for my next test", icon: BookOpen },
  { label: "Plan the rest of my week", icon: CalendarDays },
];

/**
 * The assistant panel. Until the assistant goes live it shows a suggested
 * order for what is due, worked out by the same fixed rules as Today, and
 * says plainly that the rest is coming. Docked on a desktop, a drawer
 * everywhere else (`roomy`).
 */
export function AssistantContent({ onClose, roomy = false }: { onClose: () => void; roomy?: boolean }) {
  const pathname = usePathname();
  const now = useNow();
  const view = viewForPath(pathname);
  const assignments = useAssignments();
  const openEditor = useUI((s) => s.openEditor);

  const groups = now && assignments.data ? attention(assignments.data, now) : null;
  const plan = groups ? suggestedOrder(groups) : [];
  const minutes = plan.reduce((sum, item) => sum + (item.estimate_min ?? DEFAULT_ESTIMATE_MIN), 0);
  const finish = now && plan.length ? formatClock(roundUpMinutes(addMinutes(now, minutes + 10), 5)) : null;
  const first = plan[0];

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
        {groups && (
          <section className="rounded-lg border border-gold-line bg-gold/[0.045] px-3.5 pt-3 pb-3.5">
            <div className="label-caps text-gold">Suggested order</div>
            {plan.length === 0 ? (
              <p className="mt-2 text-[13.5px] leading-[1.55] text-ink-2 pointer-coarse:text-[15px]">Nothing is due right now.</p>
            ) : (
              <>
                <p className="mt-2 text-[13.5px] leading-[1.55] pointer-coarse:text-[15px]">
                  Start with <b className="font-medium">{first.title}</b>
                  {groups.overdue.includes(first) ? ". It is overdue" : ""}
                  {plan.length > 1 ? `, then ${plan.length - 1} more` : ""}. Done by about {finish}.
                </p>
                <ol className="mt-3 grid gap-[7px] border-t border-gold/15 pt-3 text-[12.5px] text-ink-2 pointer-coarse:text-[14px]">
                  {plan.slice(0, 6).map((item, index) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => openEditor({ id: item.id })}
                        className="flex w-full items-baseline gap-2.5 text-left outline-none hover:text-ink focus-visible:text-gold"
                      >
                        <b className="w-2.5 shrink-0 font-display text-[15px] leading-none font-medium text-gold">{index + 1}</b>
                        <span className="truncate">{item.title}</span>
                        <span className="ml-auto shrink-0 text-ink-3 tabular">
                          {item.estimate_min ? formatDuration(item.estimate_min) : "no estimate"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  <ActionButton tone="gold" onClick={() => soon("The focus timer")}>
                    <Clock />
                    Start focus
                  </ActionButton>
                </div>
              </>
            )}
            <p className="mt-3 text-[11px] leading-snug text-ink-3">Worked out by fixed rules: overdue first, then by due time, shortest first.</p>
          </section>
        )}

        <section>
          <div className="label-caps px-0.5 pb-1 text-ink-3">Coming with the assistant</div>
          <div className="flex flex-col">
            {ASKS.map((ask) => (
              <button
                key={ask.label}
                type="button"
                onClick={() => soon("The assistant", "Milestone 5")}
                className="flex h-[35px] items-center gap-2.5 border-b border-line px-0.5 text-left text-[13px] text-ink-3 outline-none hover:text-ink-2 focus-visible:text-gold pointer-coarse:h-11 pointer-coarse:text-[15px]"
              >
                <ask.icon className="size-[15px] shrink-0" strokeWidth={1.7} />
                <span className="truncate">{ask.label}</span>
                <ChevronRight className="ml-auto size-[15px] shrink-0 text-ink-4" strokeWidth={1.7} />
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="shrink-0 px-3.5 pb-3.5">
        <button
          type="button"
          onClick={() => soon("The assistant", "Milestone 5")}
          className="block w-full rounded-lg border border-line-strong bg-main px-3 pt-2.5 pb-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
        >
          <span className="block min-h-[34px] text-[13px] text-ink-3 pointer-coarse:text-[15px]">Ask about your work</span>
          <span className="flex items-center gap-2 text-[11px] text-ink-3">
            The AI assistant goes live in Milestone 5.
            <span className="ml-auto grid size-[26px] shrink-0 place-items-center rounded-full bg-gold/40 text-black">
              <ArrowUp className="size-[15px]" strokeWidth={2} />
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
