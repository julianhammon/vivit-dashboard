"use client";

import { Check } from "lucide-react";
import { useToggleDone } from "@/lib/data/assignments";
import { KIND_LABEL, type Assignment, type Course } from "@/lib/data/types";
import { formatDuration } from "@/lib/dates";
import { dueText } from "@/lib/domain/due-text";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

/** One assignment: tick it off with the circle, tap the rest to edit. */
export function AssignmentRow({
  item,
  course,
  now,
  showDue = true,
  reason,
}: {
  item: Assignment;
  course: Course | undefined;
  now: Date | null;
  showDue?: boolean;
  /** Why it needs attention, in words, shown in gold after its details: "40% known". */
  reason?: string;
}) {
  const toggleDone = useToggleDone();
  const openEditor = useUI((s) => s.openEditor);
  const done = item.status === "done";
  const due = now ? dueText(item, now) : null;

  const meta = [
    course?.name,
    item.kind !== "homework" ? KIND_LABEL[item.kind] : null,
    item.estimate_min ? `about ${formatDuration(item.estimate_min)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-center gap-3 px-3.5 py-[7px] pointer-coarse:py-2.5">
      <CheckCircle checked={done} hot={due?.tone === "overdue"} label={item.title} onToggle={() => toggleDone(item)} />
      <button
        type="button"
        onClick={() => openEditor({ id: item.id })}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
      >
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-[13.5px] pointer-coarse:text-[15px]", done && "text-ink-3 line-through")}>
            {item.title}
          </span>
          {(course || meta || reason) && (
            <span className="mt-0.5 flex items-center gap-[7px] text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
              {course && (
                <span className="shrink-0 rounded-[3px] border border-line-strong px-1 py-0.5 text-[9px] leading-none font-semibold tracking-[0.09em]">
                  {course.code}
                </span>
              )}
              <span className="truncate">{meta}</span>
              {reason && (
                <span className="shrink-0 font-medium text-gold" data-reason>
                  {meta ? "· " : ""}
                  {reason}
                </span>
              )}
            </span>
          )}
        </span>
        {showDue && due && due.tone !== "none" && !done && <DueBadge text={due.text} tone={due.tone} />}
        {done && <span className="shrink-0 text-[12px] text-ink-3">Done</span>}
      </button>
    </li>
  );
}

function DueBadge({ text, tone }: { text: string; tone: "overdue" | "today" | "future" }) {
  if (tone === "overdue") {
    return (
      <span className="shrink-0 rounded-[3px] bg-gold px-[7px] py-[3px] text-[10px] leading-tight font-semibold tracking-[0.07em] whitespace-nowrap text-black uppercase">
        {text}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "shrink-0 text-[12px] whitespace-nowrap tabular pointer-coarse:text-[13px]",
        tone === "today" ? "text-ink" : "text-ink-3",
      )}
    >
      {text}
    </span>
  );
}

/** A round checkbox. The visible circle is small; the touch target around it is not. */
export function CheckCircle({
  checked,
  hot = false,
  label,
  onToggle,
}: {
  checked: boolean;
  hot?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="group -m-3 grid size-10 shrink-0 place-items-center rounded-full outline-none pointer-coarse:size-11"
    >
      <span
        className={cn(
          "grid size-4 place-items-center rounded-full border-[1.5px] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-gold/60 pointer-coarse:size-5",
          checked ? "border-gold bg-gold text-black" : hot ? "border-gold" : "border-ink-4 group-hover:border-ink-2",
        )}
      >
        {checked && <Check className="size-2.5 pointer-coarse:size-3" strokeWidth={3.5} />}
      </span>
    </button>
  );
}
