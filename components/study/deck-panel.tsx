"use client";

import { useState } from "react";
import { ListChecks, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { FieldLabel, inputClass } from "@/components/common/field";
import { MasteryBar, SheetHeader, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CourseCode, Problem, cardText } from "@/components/study/parts";
import { count, quizzable } from "@/components/study/summary";
import { useAssignments } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import { useAddCards, useCards, useDecks, useRemoveCard, useRemoveDeck, useUpdateCard, useUpdateDeck } from "@/lib/data/study";
import type { Assignment, Course, Deck, StudyCard } from "@/lib/data/types";
import { formatShortDate } from "@/lib/dates";
import { isTest } from "@/lib/domain/calendar";
import { fromISODate } from "@/lib/domain/local-date";
import { isDue, mastery, percent } from "@/lib/domain/srs";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const FRONT_MAX = 500;
const BACK_MAX = 1000;
const textarea = cn(inputClass, "h-auto min-h-[64px] resize-y py-2 leading-snug pointer-coarse:h-auto");

/** One deck: its cards to look through and change, its name, course and test, and a quiz on it. */
export function DeckPanel() {
  const panel = useUI((s) => s.deck);
  const closeDeck = useUI((s) => s.closeDeck);
  return (
    <Dialog open={panel.open} onOpenChange={(open) => !open && closeDeck()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(false, true), "flex flex-col")}>
        <DialogTitle className="sr-only">Flashcard deck</DialogTitle>
        <DialogDescription className="sr-only">A deck of flashcards: look through the cards, change them, or take a quiz on them.</DialogDescription>
        {panel.nonce > 0 && panel.id && <Body key={panel.nonce} id={panel.id} onClose={closeDeck} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ id, onClose }: { id: string; onClose: () => void }) {
  const decks = useDecks();
  const cards = useCards();
  const courses = useCourses();
  const assignments = useAssignments();
  if (decks.isPending || cards.isPending || courses.isPending || assignments.isPending) {
    return (
      <>
        <SheetHeader title="Deck" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">Loading…</p>
      </>
    );
  }
  const deck = decks.data?.find((d) => d.id === id);
  if (!deck) {
    return (
      <>
        <SheetHeader title="Deck" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">That deck is not here any more.</p>
      </>
    );
  }
  return (
    <DeckBody
      deck={deck}
      cards={(cards.data ?? []).filter((c) => c.deck_id === id)}
      courses={courses.data ?? []}
      assignments={assignments.data ?? []}
      onClose={onClose}
    />
  );
}

function DeckBody({
  deck,
  cards,
  courses,
  assignments,
  onClose,
}: {
  deck: Deck;
  cards: StudyCard[];
  courses: Course[];
  assignments: Assignment[];
  onClose: () => void;
}) {
  const removeDeck = useRemoveDeck();
  const openQuiz = useUI((s) => s.openQuiz);
  const openReview = useUI((s) => s.openReview);
  const now = new Date();
  const due = cards.filter((c) => isDue(c, now)).length;
  const known = mastery(cards, now);
  const [renaming, setRenaming] = useState(false);
  const [adding, setAdding] = useState(false);
  const course = deck.course_id ? courses.find((c) => c.id === deck.course_id) : undefined;
  const test = deck.assignment_id ? assignments.find((a) => a.id === deck.assignment_id) : undefined;
  const canQuiz = quizzable(cards);

  return (
    <>
      <SheetHeader title={deck.title} onClose={onClose} />
      <div className="scroll-y min-h-0 flex-1 px-4 pt-4 pb-5">
        {renaming ? (
          <RenameForm deck={deck} onDone={() => setRenaming(false)} />
        ) : (
          <p className="flex min-w-0 items-center gap-2 text-[13px] text-ink-2 pointer-coarse:text-[14px]">
            {course && <CourseCode code={course.code} />}
            <span className="shrink-0">{count(cards.length, "card")}</span>
            {test && (
              <>
                <span aria-hidden="true">·</span>
                <span className="min-w-0 truncate">
                  For {test.title}
                  {test.due_date ? `, ${formatShortDate(fromISODate(test.due_date))}` : ""}
                </span>
              </>
            )}
          </p>
        )}

        {cards.length > 0 && (
          <div className="mt-3 flex items-center gap-2" data-mastery={percent(known)}>
            <MasteryBar value={known} className="flex-1" />
            <span className="shrink-0 text-[12px] text-ink-2 tabular pointer-coarse:text-[13px]">
              {percent(known)} known{due > 0 ? ` · ${due} due` : ""}
            </span>
          </div>
        )}

        <div className="mt-4 flex gap-2">
          {due > 0 && (
            <button type="button" onClick={() => openReview(deck.id)} className={cn(primaryButton, "flex-1")}>
              <RotateCcw className="size-4" strokeWidth={1.9} />
              Review {due}
            </button>
          )}
          <button type="button" disabled={!canQuiz} onClick={() => openQuiz(deck.id)} className={cn(due > 0 ? quietButton : primaryButton, "flex-1")}>
            <ListChecks className="size-4" strokeWidth={1.9} />
            Quiz
          </button>
          {!renaming && (
            <button type="button" onClick={() => setRenaming(true)} className={quietButton}>
              <Pencil className="size-3.5" strokeWidth={1.8} />
              Rename
            </button>
          )}
        </div>
        {!canQuiz && <p className="mt-2 text-[12.5px] text-ink-3 pointer-coarse:text-[13.5px]">A quiz needs at least two cards, so there is something to choose between.</p>}

        <section aria-label="Cards" className="mt-6">
          <div className="flex items-center gap-2">
            <h3 className="label-caps text-[9.5px] text-ink-3">Cards</h3>
            {!adding && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="ml-auto inline-flex h-8 items-center gap-1 rounded-md px-2 text-[12.5px] text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:text-[14px]"
              >
                <Plus className="size-3.5" strokeWidth={2} />
                Add a card
              </button>
            )}
          </div>
          {adding && <AddCard deckId={deck.id} onDone={() => setAdding(false)} />}
          {cards.length === 0 ? (
            <p className="mt-2 text-[13px] text-ink-3 pointer-coarse:text-[14px]">No cards in this deck.</p>
          ) : (
            <ol className="mt-2 divide-y divide-line rounded-md border border-line">
              {cards.map((card, i) => (
                <CardRow key={card.id} card={card} number={i + 1} />
              ))}
            </ol>
          )}
        </section>

        <LinkFields deck={deck} course={course} test={test} courses={courses} assignments={assignments} />

        <button
          type="button"
          onClick={() => {
            removeDeck(deck);
            onClose();
          }}
          className="mt-6 inline-flex h-9 items-center gap-1.5 rounded-md px-1 text-[13px] text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-11 pointer-coarse:text-[14px]"
        >
          <Trash2 className="size-3.5" strokeWidth={1.8} />
          Remove this deck
        </button>
      </div>
    </>
  );
}

function RenameForm({ deck, onDone }: { deck: Deck; onDone: () => void }) {
  const update = useUpdateDeck();
  const [title, setTitle] = useState(deck.title);
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const clean = title.trim().slice(0, 80);
        if (clean && clean !== deck.title) update.mutate({ id: deck.id, patch: { title: clean } });
        onDone();
      }}
    >
      <input aria-label="Deck name" autoFocus className={cn(inputClass, "min-w-0 flex-1")} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
      <button type="submit" disabled={!title.trim()} className={quietButton}>
        Save
      </button>
      <button type="button" onClick={onDone} className={quietButton}>
        Cancel
      </button>
    </form>
  );
}

function CardRow({ card, number }: { card: StudyCard; number: number }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li>
        <CardEditor card={card} number={number} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex w-full items-start gap-3 px-3 py-2.5 text-left outline-none hover:bg-hover focus-visible:bg-hover pointer-coarse:py-3"
      >
        <span className="w-5 shrink-0 pt-px text-right text-[11.5px] text-ink-4 tabular" aria-hidden="true">
          {number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="sr-only">Change card: </span>
          <span className={cn("block text-[13.5px] font-medium text-ink pointer-coarse:text-[14.5px]", cardText)}>{card.front}</span>
          <span className={cn("mt-0.5 block text-[13px] text-ink-2 pointer-coarse:text-[14px]", cardText)}>{card.back}</span>
        </span>
        <Pencil className="mt-0.5 size-3.5 shrink-0 text-ink-4" strokeWidth={1.8} aria-hidden="true" />
      </button>
    </li>
  );
}

/** Changing a card: its question, answer, and the wrong answers a quiz offers next to it. */
function CardEditor({ card, number, onDone }: { card: StudyCard; number: number; onDone: () => void }) {
  const update = useUpdateCard();
  const remove = useRemoveCard();
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const [wrong, setWrong] = useState(() => [0, 1, 2].map((i) => card.distractors[i] ?? ""));
  const [error, setError] = useState<string | null>(null);
  const id = `card-${card.id}`;

  return (
    <form
      className="space-y-3 p-3"
      aria-label={`Card ${number}`}
      onSubmit={(e) => {
        e.preventDefault();
        const f = front.trim().slice(0, FRONT_MAX);
        const b = back.trim().slice(0, BACK_MAX);
        if (!f || !b) return setError("A card needs a question and an answer.");
        update.mutate({ id: card.id, patch: { front: f, back: b, distractors: wrong.map((w) => w.trim().slice(0, BACK_MAX)).filter(Boolean) } });
        onDone();
      }}
    >
      <div>
        <FieldLabel htmlFor={`${id}-front`}>Question</FieldLabel>
        <textarea id={`${id}-front`} rows={2} className={textarea} maxLength={FRONT_MAX} value={front} onChange={(e) => setFront(e.target.value)} />
      </div>
      <div>
        <FieldLabel htmlFor={`${id}-back`}>Answer</FieldLabel>
        <textarea id={`${id}-back`} rows={2} className={textarea} maxLength={BACK_MAX} value={back} onChange={(e) => setBack(e.target.value)} />
      </div>
      <fieldset>
        <legend className="mb-1.5 flex w-full items-baseline justify-between gap-3 text-[12.5px] font-medium text-ink-2">
          Wrong answers
          <span className="text-[11.5px] font-normal text-ink-3">Offered in quizzes</span>
        </legend>
        <div className="space-y-2">
          {wrong.map((value, i) => (
            <input
              key={i}
              aria-label={`Wrong answer ${i + 1}`}
              className={inputClass}
              maxLength={BACK_MAX}
              value={value}
              onChange={(e) => setWrong((current) => current.map((w, j) => (j === i ? e.target.value : w)))}
            />
          ))}
        </div>
      </fieldset>
      <Problem>{error}</Problem>
      <div className="flex gap-2">
        <button type="button" onClick={() => remove(card)} className={quietButton}>
          <Trash2 className="size-3.5" strokeWidth={1.8} />
          Remove
        </button>
        <button type="button" onClick={onDone} className={cn(quietButton, "ml-auto")}>
          Cancel
        </button>
        <button type="submit" className={primaryButton}>
          Save
        </button>
      </div>
    </form>
  );
}

/** A card written by hand. A quiz offers other cards' answers as its wrong answers. */
function AddCard({ deckId, onDone }: { deckId: string; onDone: () => void }) {
  const add = useAddCards();
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  return (
    <form
      className="mt-2 space-y-3 rounded-md border border-line bg-panel p-3"
      aria-label="New card"
      onSubmit={(e) => {
        e.preventDefault();
        const f = front.trim().slice(0, FRONT_MAX);
        const b = back.trim().slice(0, BACK_MAX);
        if (!f || !b) return;
        add.mutate({ deckId, cards: [{ front: f, back: b, distractors: [] }] });
        setFront("");
        setBack("");
      }}
    >
      <div>
        <FieldLabel htmlFor="new-card-front">Question</FieldLabel>
        <textarea id="new-card-front" rows={2} autoFocus className={textarea} maxLength={FRONT_MAX} value={front} onChange={(e) => setFront(e.target.value)} />
      </div>
      <div>
        <FieldLabel htmlFor="new-card-back">Answer</FieldLabel>
        <textarea id="new-card-back" rows={2} className={textarea} maxLength={BACK_MAX} value={back} onChange={(e) => setBack(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onDone} className={cn(quietButton, "ml-auto")}>
          Done
        </button>
        <button type="submit" disabled={!front.trim() || !back.trim()} className={quietButton}>
          <Plus className="size-4" strokeWidth={2} />
          Add card
        </button>
      </div>
    </form>
  );
}

/** The course a deck belongs to and the test it is for. */
function LinkFields({
  deck,
  course,
  test,
  courses,
  assignments,
}: {
  deck: Deck;
  course: Course | undefined;
  test: Assignment | undefined;
  courses: Course[];
  assignments: Assignment[];
}) {
  const update = useUpdateDeck();
  const tests = assignments
    .filter((a) => isTest(a) && (a.status !== "done" || a.id === deck.assignment_id))
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));

  return (
    <div className="mt-6 grid grid-cols-2 gap-3">
      <div className="min-w-0">
        <FieldLabel htmlFor="deck-course">Course</FieldLabel>
        <select
          id="deck-course"
          className={inputClass}
          value={course?.id ?? ""}
          onChange={(e) => update.mutate({ id: deck.id, patch: { course_id: e.target.value || null } })}
        >
          <option value="">None</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <FieldLabel htmlFor="deck-test">For a test</FieldLabel>
        <select
          id="deck-test"
          className={inputClass}
          value={test?.id ?? ""}
          onChange={(e) => {
            const picked = tests.find((t) => t.id === e.target.value);
            // A deck with no course takes the test's.
            const courseId = !course && picked?.course_id ? { course_id: picked.course_id } : {};
            update.mutate({ id: deck.id, patch: { assignment_id: picked?.id ?? null, ...courseId } });
          }}
        >
          <option value="">None</option>
          {tests.map((t) => (
            <option key={t.id} value={t.id}>
              {`${t.title}${t.due_date ? ` · ${formatShortDate(fromISODate(t.due_date))}` : ""}`}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
