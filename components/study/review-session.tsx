"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { SheetHeader, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useCards, useDecks, useReviewCard, useUndoReview } from "@/lib/data/study";
import type { CardReview, Grade, StudyCard } from "@/lib/data/types";
import { GRADES, intervalLabel, preview, rate, reviewQueue } from "@/lib/domain/srs";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** Cards that come back within this long are asked again in the same sitting. */
const AGAIN_WITHIN_MS = 20 * 60_000;

/** Reviewing what is due: the question, the answer on a tap, then how well it was known. */
export function ReviewSession() {
  const review = useUI((s) => s.review);
  const closeReview = useUI((s) => s.closeReview);
  return (
    <Dialog open={review.open} onOpenChange={(open) => !open && closeReview()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(true), "flex flex-col md:h-[min(88vh,640px)]")}>
        <DialogTitle className="sr-only">Review flashcards</DialogTitle>
        <DialogDescription className="sr-only">See the question, show the answer, then say how well you knew it.</DialogDescription>
        {review.nonce > 0 && <Session key={review.nonce} deckId={review.id} onDone={closeReview} />}
      </DialogContent>
    </Dialog>
  );
}

function Session({ deckId, onDone }: { deckId: string | null; onDone: () => void }) {
  const cards = useCards();
  const decks = useDecks();
  const reviewCard = useReviewCard();
  const undoReview = useUndoReview();
  const clock = useNow();
  const deck = deckId ? decks.data?.find((d) => d.id === deckId) : null;

  // The queue is fixed when the review starts; cards missed come round again at the end.
  const [queue, setQueue] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [history, setHistory] = useState<{ review: CardReview; requeued: boolean }[]>([]);
  const [startedWith, setStartedWith] = useState(0);

  const all = cards.data ?? [];
  const mine = (c: StudyCard) => !deckId || c.deck_id === deckId;
  if (queue === null && !cards.isPending && !decks.isPending) {
    const due = reviewQueue(all.filter(mine), new Date());
    setQueue(due.map((c) => c.id));
    setStartedWith(due.length);
  }

  const card: StudyCard | undefined = queue && index < queue.length ? all.find((c) => c.id === queue[index]) : undefined;
  const done = queue !== null && index >= queue.length;

  function answer(grade: Grade) {
    if (!card || !shown) return;
    const now = new Date();
    const after = rate(card, grade, now);
    const review = reviewCard(card, grade, after, now);
    const comesBack = Date.parse(after.due) - now.getTime() < AGAIN_WITHIN_MS;
    if (comesBack) setQueue((q) => [...(q ?? []), card.id]);
    setHistory((h) => [...h, { review, requeued: comesBack }]);
    setIndex((i) => i + 1);
    setShown(false);
  }

  function undo() {
    const last = history.at(-1);
    if (!last) return;
    undoReview(last.review);
    if (last.requeued) setQueue((q) => (q ?? []).slice(0, -1));
    setHistory((h) => h.slice(0, -1));
    setIndex((i) => Math.max(0, i - 1));
    setShown(true);
  }

  // On a keyboard: Space shows the answer, 1 to 4 answer, Z takes the last answer back.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === " " || event.key === "Enter") {
        if (!shown && card) {
          event.preventDefault();
          setShown(true);
        }
      } else if (["1", "2", "3", "4"].includes(event.key) && shown) {
        answer(Number(event.key) as Grade);
      } else if (event.key.toLowerCase() === "z" && history.length) {
        undo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const labels = card && shown ? preview(card, new Date()) : null;
  const remaining = queue ? queue.length - index : 0;
  const nextDue = done
    ? all
        .filter(mine)
        .map((c) => Date.parse(c.due))
        .sort((a, b) => a - b)[0]
    : undefined;

  return (
    <>
      <SheetHeader title={deck ? deck.title : "Review"} onClose={onDone}>
        {queue && !done && (
          <span className="text-[12.5px] text-ink-3 tabular" data-left>
            {remaining} left
          </span>
        )}
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-6 pb-5">
        {queue === null ? (
          <p className="text-center text-[14px] text-ink-3">Loading…</p>
        ) : startedWith === 0 && history.length === 0 ? (
          <div className="m-auto text-center">
            <h2 className="font-display text-[26px] font-medium">Nothing due</h2>
            <p className="mt-2 text-[14px] text-ink-2">Every card is scheduled for later. Come back when one is due, or add more cards.</p>
            <button type="button" onClick={onDone} className={cn(primaryButton, "mt-6")}>
              Done
            </button>
          </div>
        ) : done ? (
          <div className="m-auto text-center" data-review-done>
            <p className="label-caps text-[10px] text-gold">All done</p>
            <h2 className="mt-2 font-display text-[28px] font-medium">{history.length} answered</h2>
            <p className="mt-2 text-[14px] text-ink-2">
              {nextDue ? `The next card is due in ${intervalLabel(Math.max(60_000, nextDue - (clock?.getTime() ?? nextDue)))}.` : "Nothing more is due."}
            </p>
            <div className="mt-6 flex justify-center gap-2">
              {history.length > 0 && (
                <button type="button" onClick={undo} className={quietButton}>
                  <RotateCcw className="size-4" strokeWidth={1.9} />
                  Undo last
                </button>
              )}
              <button type="button" onClick={onDone} className={primaryButton}>
                Done
              </button>
            </div>
          </div>
        ) : card ? (
          <>
            <div className="flex flex-1 flex-col justify-center text-center">
              <p className="font-display text-[24px] leading-snug font-medium text-ink md:text-[26px]" data-front>
                {card.front}
              </p>
              {shown && (
                <>
                  <div className="mx-auto my-5 h-px w-16 bg-line-strong" />
                  <p className="text-[17px] leading-relaxed whitespace-pre-line text-ink-2" data-back>
                    {card.back}
                  </p>
                </>
              )}
            </div>
            <div className="mt-6">
              {!shown ? (
                <button type="button" onClick={() => setShown(true)} className={cn(primaryButton, "h-12 w-full text-[15px]")}>
                  Show answer
                </button>
              ) : (
                <div role="group" aria-label="How well did you know it" className="grid grid-cols-4 gap-2">
                  {GRADES.map(({ grade, label }) => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => answer(grade)}
                      aria-label={`${label}, back in ${labels?.[grade] ?? ""}`}
                      className={cn(
                        "flex h-14 flex-col items-center justify-center rounded-md border text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-16",
                        grade === 3
                          ? "border-gold bg-gold text-black hover:opacity-90"
                          : grade === 1
                            ? "border-gold-line text-gold hover:bg-gold/[0.06]"
                            : "border-line-strong text-ink hover:bg-hover",
                      )}
                    >
                      {label}
                      <span className={cn("text-[11px] font-normal tabular", grade === 3 ? "text-black/70" : "text-ink-3")}>{labels?.[grade]}</span>
                    </button>
                  ))}
                </div>
              )}
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={undo}
                  className="mx-auto mt-3 flex items-center gap-1.5 rounded px-2 py-1 text-[12.5px] text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:py-2"
                >
                  <RotateCcw className="size-3.5" strokeWidth={1.9} />
                  Undo last answer
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="m-auto text-[14px] text-ink-3">That card has gone.</p>
        )}
      </div>
    </>
  );
}
