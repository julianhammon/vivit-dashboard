"use client";

import { Check } from "lucide-react";
import { useDayDrag } from "@/components/calendar/day-drag";
import { useToggleDone } from "@/lib/data/assignments";
import type { Assignment, Course } from "@/lib/data/types";
import { formatDuration } from "@/lib/dates";
import { isTest } from "@/lib/domain/calendar";
import { formatTimeOfDay } from "@/lib/domain/local-date";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

// Something due, as it appears on the calendar. Press and drag it (hold
// first with a finger) to move it to another day; tap it to open it.

const dragProps = "touch-pan-y select-none [-webkit-touch-callout:none]";

function tone(item: Assignment, today: string | null) {
  if (item.status === "done") return "done";
  if (today && item.due_date && item.due_date < today) return "late";
  return isTest(item) ? "test" : "plain";
}

/** A one-line chip, for a day in the month grid. */
export function ItemChip({ item, today }: { item: Assignment; today: string | null }) {
  const drag = useDayDrag();
  const openEditor = useUI((s) => s.openEditor);
  const t = tone(item, today);
  return (
    <button
      type="button"
      onPointerDown={(e) => drag.press(e, item)}
      onClick={(e) => {
        e.stopPropagation();
        if (!drag.justDropped()) openEditor({ id: item.id });
      }}
      title={item.title}
      className={cn(
        "block w-full truncate rounded-[4px] px-1.5 py-[3px] text-left text-[11.5px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-gold/60",
        dragProps,
        t === "test" && "bg-gold-soft font-medium text-gold",
        t === "plain" && "bg-hover text-ink-2 hover:text-ink",
        t === "late" && "bg-gold font-medium text-black",
        t === "done" && "text-ink-4 line-through",
        drag.dragging?.id === item.id && "opacity-40",
      )}
    >
      {item.due_time && <span className="mr-1 tabular opacity-75">{formatTimeOfDay(item.due_time).replace(":00", "").replace(" ", "").toLowerCase()}</span>}
      {item.title}
    </button>
  );
}

/**
 * A row with a tick box, for a day's list and the stacked week. As a card
 * (the week's columns) it drops the tick box and lets the title wrap.
 */
export function ItemRow({ item, course, today, card = false }: { item: Assignment; course: Course | undefined; today: string | null; card?: boolean }) {
  const drag = useDayDrag();
  const openEditor = useUI((s) => s.openEditor);
  const toggleDone = useToggleDone();
  const t = tone(item, today);
  const done = t === "done";
  const meta = [item.due_time ? formatTimeOfDay(item.due_time) : null, isTest(item) ? (item.kind === "quiz" ? "Quiz" : "Test") : null, item.estimate_min ? formatDuration(item.estimate_min) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-md border",
        card ? "px-2 py-1.5" : "px-2.5 py-2",
        t === "test" ? "border-gold-line bg-gold-soft" : "border-line bg-panel",
        drag.dragging?.id === item.id && "opacity-40",
      )}
    >
      {!card && (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={item.title}
          onClick={() => toggleDone(item)}
          className={cn(
            "mt-px grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] outline-none focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:size-[22px]",
            done ? "border-gold bg-gold text-black" : t === "late" ? "border-gold" : "border-line-strong hover:border-ink-4",
          )}
        >
          {done && <Check className="size-3" strokeWidth={3} />}
        </button>
      )}
      <button
        type="button"
        onPointerDown={(e) => drag.press(e, item)}
        onClick={() => {
          if (!drag.justDropped()) openEditor({ id: item.id });
        }}
        className={cn("min-w-0 flex-1 text-left outline-none focus-visible:underline", dragProps)}
      >
        <span className={cn("block leading-snug", card ? "line-clamp-2 text-[12px] pointer-coarse:text-[13px]" : "text-[13px] pointer-coarse:text-[14.5px]", done ? "text-ink-3 line-through" : t === "late" ? "font-medium text-gold" : "text-ink")}>
          {item.title}
        </span>
        {(course || meta) && (
          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-3 pointer-coarse:text-[12px]">
            {course && <span className="shrink-0 rounded-[3px] border border-line-strong px-1 py-px text-[9px] leading-none font-semibold tracking-[0.08em]">{course.code}</span>}
            <span className="truncate">{meta}</span>
          </span>
        )}
      </button>
    </div>
  );
}
