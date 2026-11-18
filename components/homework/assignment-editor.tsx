"use client";

import { AskAbout } from "@/components/homework/ask-about";
import { useMemo, useState } from "react";
import { CalendarDays, Check, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ChoiceChips, FieldLabel, FormError, TextArea, inputClass } from "@/components/common/field";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAssignments, useCreateAssignment, useRemoveAssignment, useToggleDone, useUpdateAssignment } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import { KINDS, KIND_LABEL, type Assignment, type Course, type Kind } from "@/lib/data/types";
import { addDays, formatDuration, startOfDay, weekdayAbbr } from "@/lib/dates";
import { dueText } from "@/lib/domain/due-text";
import { fromISODate, toISODate } from "@/lib/domain/local-date";
import { parseQuickAdd } from "@/lib/domain/quick-add";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const ESTIMATES = [
  { value: 15, label: "15 min" },
  { value: 30, label: "30 min" },
  { value: 45, label: "45 min" },
  { value: 60, label: "1 h" },
  { value: 90, label: "1.5 h" },
  { value: 120, label: "2 h" },
  { value: 180, label: "3 h" },
];

const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/**
 * Adding and editing an assignment. One instance lives in the app shell and
 * anything can open it through the UI store. It is a single dialog whose CSS
 * makes it a bottom sheet on narrow screens and a centred panel on wide ones.
 * Swapping components instead would rebuild the form, and lose what was typed,
 * whenever the width crossed the line, for example when a phone is rotated.
 */
export function AssignmentEditor() {
  const editor = useUI((s) => s.editor);
  const closeEditor = useUI((s) => s.closeEditor);
  const assignments = useAssignments();
  const courses = useCourses();

  const existing = editor.id ? assignments.data?.find((a) => a.id === editor.id) : undefined;
  const title = editor.id ? "Edit assignment" : "New assignment";
  const description = editor.id ? "Change the details, then save." : "Type it the way you would say it, or fill in the details.";

  const form =
    editor.nonce > 0 ? (
      <EditorForm
        key={editor.nonce}
        existing={existing}
        defaultDate={editor.date}
        courses={courses.data ?? []}
        onDone={closeEditor}
      />
    ) : null;

  return (
    <Dialog open={editor.open} onOpenChange={(open) => !open && closeEditor()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "gap-0 overflow-hidden bg-side p-0 ring-line",
          // Wide screens: a centred panel.
          "md:max-h-[88vh] md:max-w-[560px]",
          // Narrow screens: a sheet along the bottom edge, clear of the status bar.
          "max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0",
          "max-md:max-h-[calc(100%-env(safe-area-inset-top)-12px)] max-md:rounded-t-2xl max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)]",
        )}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{description}</DialogDescription>
        {form}
      </DialogContent>
    </Dialog>
  );
}

function EditorForm({
  existing,
  defaultDate,
  courses,
  onDone,
}: {
  existing: Assignment | undefined;
  defaultDate: string | null;
  courses: Course[];
  onDone: () => void;
}) {
  const isNew = !existing;
  const create = useCreateAssignment();
  const update = useUpdateAssignment();
  const remove = useRemoveAssignment();
  const toggleDone = useToggleDone();

  // "Now" is only read in event handlers and here, on the client.
  const [now] = useState(() => new Date());
  const today = startOfDay(now);

  const [text, setText] = useState(existing?.title ?? "");
  const [courseId, setCourseId] = useState<string | null>(existing?.course_id ?? null);
  const [kind, setKind] = useState<Kind>(existing?.kind ?? "homework");
  const [dueDate, setDueDate] = useState<string | null>(existing ? existing.due_date : defaultDate);
  const [dueTime, setDueTime] = useState<string | null>(existing?.due_time ?? null);
  const [estimate, setEstimate] = useState<number | null>(existing?.estimate_min ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [showNotes, setShowNotes] = useState(Boolean(existing?.notes));
  const [showCalendar, setShowCalendar] = useState(false);
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set(defaultDate ? ["date"] : []));
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(() => (isNew ? parseQuickAdd(text, courses, now) : null), [isNew, text, courses, now]);
  const title = isNew ? (parsed?.title ?? "") : text.trim();

  // While adding, whatever the typed line says fills in any field not set by hand.
  const shown = {
    courseId: isNew && !touched.has("course") ? (parsed?.course_id ?? null) : courseId,
    kind: isNew && !touched.has("kind") ? (parsed?.kind ?? "homework") : kind,
    dueDate: isNew && !touched.has("date") ? (parsed?.due_date ?? defaultDate) : dueDate,
    dueTime: isNew && !touched.has("time") ? (parsed?.due_time ?? null) : dueTime,
    estimate: isNew && !touched.has("estimate") ? (parsed?.estimate_min ?? null) : estimate,
  };

  function touch(field: string) {
    setTouched((prev) => new Set(prev).add(field));
  }

  const dateChips = [
    { value: toISODate(today), label: "Today" },
    { value: toISODate(addDays(today, 1)), label: "Tomorrow" },
    ...[2, 3, 4, 5, 6].map((offset) => {
      const d = addDays(today, offset);
      return { value: toISODate(d), label: `${weekdayAbbr(d)} ${d.getDate()}` };
    }),
  ];
  if (shown.dueDate && !dateChips.some((c) => c.value === shown.dueDate)) {
    dateChips.push({ value: shown.dueDate, label: monthDay.format(fromISODate(shown.dueDate)) });
  }

  // A typed estimate like "~40m" gets its own chip when it is not a preset.
  const estimateChips =
    shown.estimate && !ESTIMATES.some((e) => e.value === shown.estimate)
      ? [...ESTIMATES, { value: shown.estimate, label: formatDuration(shown.estimate) }].sort((a, b) => a.value - b.value)
      : ESTIMATES;

  function save() {
    if (!title) {
      setError("Give it a title.");
      return;
    }
    const draft = {
      title: title.slice(0, 200),
      course_id: shown.courseId,
      kind: shown.kind,
      due_date: shown.dueDate,
      due_time: shown.dueDate ? shown.dueTime : null,
      estimate_min: shown.estimate,
      notes: notes.trim() ? notes.trim().slice(0, 5000) : null,
    };
    if (isNew) {
      create.mutate({ id: crypto.randomUUID(), ...draft });
      const due = dueText(draft, new Date());
      toast(`Added “${draft.title}”`, { description: draft.due_date ? `Due ${due.text}` : "No due date" });
    } else {
      update.mutate({ id: existing.id, patch: draft });
    }
    onDone();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex max-h-[inherit] min-h-0 flex-col"
    >
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line pr-1.5 pl-4">
        <span className="font-display text-[19px] leading-none font-medium">{isNew ? "New assignment" : "Edit assignment"}</span>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close"
          className="ml-auto grid size-9 place-items-center rounded-full text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-11"
        >
          <X className="size-[18px]" strokeWidth={1.7} />
        </button>
      </header>

      <div className="scroll-y min-h-0 flex-1 space-y-5 px-4 pt-4 pb-5">
        <div>
          <input
            aria-label={isNew ? "What is due" : "Title"}
            className={cn(inputClass, "h-12 text-[16px]")}
            placeholder={isNew ? "chem lab due friday 5pm" : "Title"}
            autoFocus
            enterKeyHint="done"
            value={text}
            maxLength={240}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
          />
          {isNew && parsed && text.trim() && parsed.title !== text.trim() && (
            <p className="mt-1.5 text-[12.5px] text-ink-3">
              Saves as <span className="text-ink-2">“{parsed.title}”</span>
            </p>
          )}
        </div>

        <div>
          <FieldLabel>Due</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            <ChoiceChips
              label="Due date"
              allowNone
              value={shown.dueDate}
              options={dateChips}
              onChange={(value) => {
                touch("date");
                setDueDate(value);
              }}
            />
            <button
              type="button"
              aria-expanded={showCalendar}
              onClick={() => setShowCalendar((v) => !v)}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:text-[14px]",
                showCalendar ? "border-gold text-gold" : "border-line-strong text-ink-2 hover:text-ink",
              )}
            >
              <CalendarDays className="size-3.5" strokeWidth={1.8} />
              Pick a date
            </button>
          </div>

          {showCalendar && (
            <div className="mt-2 flex justify-center rounded-lg border border-line bg-main">
              <Calendar
                mode="single"
                weekStartsOn={0}
                selected={shown.dueDate ? fromISODate(shown.dueDate) : undefined}
                defaultMonth={shown.dueDate ? fromISODate(shown.dueDate) : today}
                onSelect={(date) => {
                  touch("date");
                  setDueDate(date ? toISODate(date) : null);
                  setShowCalendar(false);
                }}
                className="bg-transparent [--cell-size:--spacing(9)] pointer-coarse:[--cell-size:--spacing(10)]"
              />
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <input
              type="time"
              aria-label="Due time"
              disabled={!shown.dueDate}
              value={shown.dueTime ? shown.dueTime.slice(0, 5) : ""}
              onChange={(e) => {
                touch("time");
                setDueTime(e.target.value ? `${e.target.value}:00` : null);
              }}
              className={cn(inputClass, "w-36 [color-scheme:dark]")}
            />
            {shown.dueTime ? (
              <button
                type="button"
                onClick={() => {
                  touch("time");
                  setDueTime(null);
                }}
                className="text-[12.5px] text-ink-3 underline-offset-2 hover:text-ink hover:underline pointer-coarse:text-[14px]"
              >
                No time
              </button>
            ) : (
              <span className="text-[12.5px] text-ink-3 pointer-coarse:text-[13.5px]">
                {shown.dueDate ? "Optional. Without a time it is due by the end of the day." : "Pick a day first."}
              </span>
            )}
          </div>
        </div>

        <div>
          <FieldLabel>Course</FieldLabel>
          {courses.length > 0 ? (
            <ChoiceChips
              label="Course"
              allowNone
              value={shown.courseId}
              options={courses.map((c) => ({ value: c.id, label: c.name }))}
              onChange={(value) => {
                touch("course");
                setCourseId(value);
              }}
            />
          ) : (
            <p className="text-[13px] text-ink-3">No courses yet. Add them in Settings.</p>
          )}
        </div>

        <div>
          <FieldLabel>Type</FieldLabel>
          <ChoiceChips
            label="Type"
            value={shown.kind}
            options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
            onChange={(value) => {
              if (!value) return;
              touch("kind");
              setKind(value);
            }}
          />
        </div>

        <div>
          <FieldLabel hint="Optional">How long it will take</FieldLabel>
          <ChoiceChips
            label="Estimate"
            allowNone
            value={shown.estimate}
            options={estimateChips}
            onChange={(value) => {
              touch("estimate");
              setEstimate(value);
            }}
          />
        </div>

        <div>
          {showNotes ? (
            <>
              <FieldLabel htmlFor="notes">Notes</FieldLabel>
              <TextArea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={5000} />
            </>
          ) : (
            <button type="button" onClick={() => setShowNotes(true)} className="text-[13px] text-ink-3 hover:text-ink pointer-coarse:text-[14px]">
              + Add notes
            </button>
          )}
        </div>

        {existing && <AskAbout item={existing} onClose={onDone} />}

        <FormError>{error}</FormError>
      </div>

      <footer className="flex shrink-0 items-center gap-2 border-t border-line px-4 py-3">
        {existing && (
          <>
            <button
              type="button"
              onClick={() => {
                remove(existing);
                onDone();
              }}
              aria-label="Delete"
              className="grid size-10 place-items-center rounded-md text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-12"
            >
              <Trash2 className="size-[18px]" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={() => {
                toggleDone(existing);
                onDone();
              }}
              className="flex h-10 items-center gap-1.5 rounded-md border border-line-strong px-3 text-[13.5px] text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-12 pointer-coarse:text-[15px]"
            >
              <Check className="size-4" strokeWidth={2} />
              {existing.status === "done" ? "Not done" : "Done"}
            </button>
          </>
        )}
        <button
          type="submit"
          className="ml-auto flex h-10 min-w-24 items-center justify-center rounded-md bg-gold px-5 text-[14px] font-medium text-black outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50 pointer-coarse:h-12 pointer-coarse:text-[15px]"
          disabled={!title}
        >
          {isNew ? "Add" : "Save"}
        </button>
      </footer>
    </form>
  );
}
