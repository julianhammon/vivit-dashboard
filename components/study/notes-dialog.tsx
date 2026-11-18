"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { ChoiceChips, FieldLabel, inputClass } from "@/components/common/field";
import { SheetHeader, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Problem, cardText } from "@/components/study/parts";
import { photoToJpeg, type Photo } from "@/components/study/photo";
import { NOTES_IMAGE_MAX, NOTES_TEXT_MAX, TOPIC_MAX } from "@/components/study/limits";
import { count } from "@/components/study/summary";
import { postAI, refusalOf, useAccess } from "@/lib/assistant/access";
import { useAssignments } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import { useAddDeck } from "@/lib/data/study";
import type { Assignment } from "@/lib/data/types";
import { formatShortDate } from "@/lib/dates";
import { fromISODate } from "@/lib/domain/local-date";
import type { CardsResult } from "@/lib/study/cards";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const DECK_NAME_MAX = 80;
const textarea = cn(inputClass, "h-auto resize-y py-2.5 leading-snug pointer-coarse:h-auto");

/**
 * Flashcards from notes: paste them or add a photo of a page, Claude writes
 * the cards, and the student keeps the ones they want. Nothing is saved
 * until they press Keep.
 */
export function NotesDialog() {
  const notes = useUI((s) => s.notes);
  const closeNotes = useUI((s) => s.closeNotes);
  return (
    <Dialog open={notes.open} onOpenChange={(open) => !open && closeNotes()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(false, true), "flex flex-col")}>
        <DialogTitle className="sr-only">Flashcards from notes</DialogTitle>
        <DialogDescription className="sr-only">Paste your notes or add a photo of a page, then choose which cards to keep.</DialogDescription>
        {notes.nonce > 0 && <NotesForm key={notes.nonce} topic={notes.topic} assignmentId={notes.assignmentId} onDone={closeNotes} />}
      </DialogContent>
    </Dialog>
  );
}

const forTest = (test: Assignment) => `${test.title}${test.due_date ? `, ${formatShortDate(fromISODate(test.due_date))}` : ""}`;

function NotesForm({ topic: startTopic, assignmentId, onDone }: { topic: string | null; assignmentId: string | null; onDone: () => void }) {
  const code = useAccess((s) => s.code);
  const courses = useCourses();
  const assignments = useAssignments();
  const addDeck = useAddDeck();
  const openDeck = useUI((s) => s.openDeck);
  const fileRef = useRef<HTMLInputElement>(null);
  const test = assignmentId ? assignments.data?.find((a) => a.id === assignmentId) : undefined;

  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [topic, setTopic] = useState(startTopic ?? "");
  const [pending, setPending] = useState<AbortController | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CardsResult | null>(null);
  const [keep, setKeep] = useState<Set<number>>(new Set());
  const [name, setName] = useState("");
  const [courseId, setCourseId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Closing the panel while Claude is still writing stops the request.
  useEffect(() => {
    if (!pending) return;
    return () => pending.abort();
  }, [pending]);

  async function addPhoto(file: File) {
    setError(null);
    setReadingPhoto(true);
    try {
      setPhoto(await photoToJpeg(file, NOTES_IMAGE_MAX));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file could not be opened as a photo.");
    } finally {
      setReadingPhoto(false);
    }
  }

  async function make() {
    if (pending) return;
    const notes = text.trim();
    if (!notes && !photo) return setError("Paste some notes or add a photo.");
    if (notes.length > NOTES_TEXT_MAX) {
      return setError(`That is ${notes.length.toLocaleString("en-US")} characters of notes. The most at once is ${NOTES_TEXT_MAX.toLocaleString("en-US")}. Try half of them.`);
    }
    const controller = new AbortController();
    setPending(controller);
    setError(null);
    try {
      const res = await postAI(
        "/api/study/cards",
        {
          text: notes || undefined,
          image: photo ? { data: photo.base64, type: "image/jpeg" } : undefined,
          topic: topic.trim().slice(0, TOPIC_MAX) || undefined,
        },
        controller.signal,
      );
      if (!res.ok) return setError((await refusalOf(res, "Could not make cards just now. Try again.")).error);
      const body = (await res.json().catch(() => null)) as CardsResult | null;
      if (!body || !Array.isArray(body.cards)) return setError("The cards came back unreadable. Try again.");
      if (body.cards.length === 0) return setError(body.note || "There was nothing in that to make cards from.");
      setResult(body);
      setKeep(new Set(body.cards.map((_, i) => i)));
      setName(body.deck_name);
      setCourseId((current) => current ?? test?.course_id ?? null);
    } catch {
      if (!controller.signal.aborted) setError("Could not reach VIVIT. Check the connection and try again.");
    } finally {
      setPending((current) => (current === controller ? null : current));
    }
  }

  function toggle(i: number) {
    setKeep((current) => {
      const next = new Set(current);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function keepCards() {
    if (!result || saving) return;
    const cards = result.cards.filter((_, i) => keep.has(i)).map(({ front, back, distractors }) => ({ front, back, distractors }));
    if (cards.length === 0) return;
    const id = crypto.randomUUID();
    const title = (name.trim() || result.deck_name).slice(0, DECK_NAME_MAX);
    setSaving(true);
    setError(null);
    addDeck.mutate(
      { deck: { id, title, course_id: courseId, assignment_id: test?.id ?? null }, cards },
      {
        onSuccess: () => {
          onDone();
          openDeck(id);
        },
        onError: (e) => {
          setSaving(false);
          setError(`Could not save the cards on this device.${e instanceof Error && e.message ? ` ${e.message}` : ""}`);
        },
      },
    );
  }

  const busy = pending !== null;
  const courseOptions = (courses.data ?? []).map((c) => ({ value: c.id, label: c.name }));

  return (
    <>
      <SheetHeader title={result ? "Check the cards" : "Make flashcards"} onClose={onDone} />
      <div className="scroll-y min-h-0 flex-1 px-4 pt-4 pb-4">
        {!result ? (
          <>
            {!code && <AccessCode />}
            <p className={cn("text-[13.5px] leading-relaxed text-ink-2 pointer-coarse:text-[14.5px]", !code && "mt-4")}>
              {test && (
                <>
                  For <b className="font-medium text-ink">{forTest(test)}</b>.{" "}
                </>
              )}
              Paste your notes, or add a photo of your notes or a textbook page. Claude writes a card for each idea, with wrong answers for quizzes.
            </p>
            <textarea
              aria-label="Your notes"
              rows={7}
              className={cn(textarea, "mt-3 min-h-[150px]")}
              placeholder="Mitochondria make ATP by cellular respiration. They have a double membrane and their own DNA…"
              value={text}
              disabled={busy}
              onChange={(e) => setText(e.target.value)}
            />
            {photo ? (
              <div className="mt-3 flex items-center gap-3 rounded-md border border-line bg-panel p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- a photo on this device, not a page image */}
                <img src={`data:image/jpeg;base64,${photo.base64}`} alt="The photo to make cards from" className="size-14 shrink-0 rounded object-cover" />
                <span className="min-w-0 flex-1 text-[13px] text-ink-2">Photo added</span>
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  disabled={busy}
                  aria-label="Remove the photo"
                  className="grid size-10 shrink-0 place-items-center rounded-full text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-11"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy || readingPhoto} className={cn(quietButton, "mt-3 w-full")}>
                {readingPhoto ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" strokeWidth={1.8} />}
                {readingPhoto ? "Getting the photo ready…" : "Add a photo"}
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Photo of notes"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void addPhoto(file);
              }}
            />
            <div className="mt-4">
              <FieldLabel htmlFor="notes-topic" hint="Optional">
                What it is for
              </FieldLabel>
              <input
                id="notes-topic"
                className={inputClass}
                placeholder="Biology test on cells, Friday"
                maxLength={TOPIC_MAX}
                value={topic}
                disabled={busy}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>
          </>
        ) : (
          <>
            <p className="flex items-start gap-2 text-[13.5px] leading-snug text-ink pointer-coarse:text-[14.5px]">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.8} aria-hidden="true" />
              Made by AI (Claude). Check each card before you keep it.
            </p>
            {result.note && <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3 pointer-coarse:text-[14px]">{result.note}</p>}
            <div className="mt-4">
              <FieldLabel htmlFor="notes-deck">Deck name</FieldLabel>
              <input id="notes-deck" className={inputClass} maxLength={DECK_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            {courseOptions.length > 0 && (
              <div className="mt-4">
                <FieldLabel>Course</FieldLabel>
                <ChoiceChips label="Course" allowNone options={courseOptions} value={courseId} onChange={setCourseId} />
              </div>
            )}
            {test && <p className="mt-3 text-[12.5px] text-ink-3 pointer-coarse:text-[13.5px]">For {forTest(test)}.</p>}
            <div className="mt-5 flex items-baseline gap-3">
              <span className="label-caps text-[9.5px] text-ink-3">Cards</span>
              <span className="ml-auto text-[12px] text-ink-3 tabular pointer-coarse:text-[13px]">
                {keep.size} of {result.cards.length} ticked
              </span>
            </div>
            <ul className="mt-2 space-y-1.5" aria-label="Cards to keep">
              {result.cards.map((card, i) => {
                const on = keep.has(i);
                return (
                  <li key={i}>
                    <label
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors",
                        on ? "border-line-strong bg-panel" : "border-line text-ink-3",
                      )}
                    >
                      <input type="checkbox" checked={on} onChange={() => toggle(i)} className="mt-0.5 size-[18px] shrink-0 accent-gold" />
                      <span className="min-w-0">
                        <span className={cn("block text-[13.5px] font-medium pointer-coarse:text-[14.5px]", on ? "text-ink" : "text-ink-3", cardText)}>{card.front}</span>
                        <span className={cn("mt-0.5 block text-[13px] pointer-coarse:text-[14px]", on ? "text-ink-2" : "text-ink-3", cardText)}>{card.back}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {error && (
        <div className="shrink-0 px-4 pb-3">
          <Problem>{error}</Problem>
        </div>
      )}
      <footer className="flex shrink-0 items-center gap-2 border-t border-line px-4 py-3">
        {!result ? (
          busy ? (
            <>
              <span role="status" className="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-ink-3 pointer-coarse:text-[13.5px]">
                <Loader2 className="size-4 shrink-0 animate-spin text-gold" aria-hidden="true" />
                Writing cards. This takes about 20 seconds.
              </span>
              <button type="button" onClick={() => pending?.abort()} className={quietButton}>
                Stop
              </button>
            </>
          ) : (
            <button type="button" onClick={make} disabled={!code || readingPhoto || (!text.trim() && !photo)} className={cn(primaryButton, "ml-auto")}>
              <Sparkles className="size-4" strokeWidth={1.8} />
              Make cards
            </button>
          )
        ) : (
          <>
            <button type="button" onClick={() => setResult(null)} disabled={saving} className={quietButton}>
              Back
            </button>
            <button type="button" onClick={keepCards} disabled={keep.size === 0 || saving} className={cn(primaryButton, "ml-auto")}>
              Keep {count(keep.size, "card")}
            </button>
          </>
        )}
      </footer>
    </>
  );
}

/** The AI is behind an access code. Asked for here the first time, and again if the server turns it down. */
function AccessCode() {
  const setCode = useAccess((s) => s.setCode);
  const [value, setValue] = useState("");
  return (
    <form
      className="rounded-md border border-gold-line bg-panel p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) setCode(value.trim());
      }}
    >
      <p className="mb-3 text-[13px] leading-relaxed text-ink-2 pointer-coarse:text-[14px]">Flashcards from notes use the AI. Enter the access code you were given.</p>
      <FieldLabel htmlFor="notes-code">Access code</FieldLabel>
      <div className="flex gap-2">
        <input
          id="notes-code"
          className={cn(inputClass, "min-w-0 flex-1")}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" disabled={!value.trim()} className={quietButton}>
          Save
        </button>
      </div>
    </form>
  );
}
