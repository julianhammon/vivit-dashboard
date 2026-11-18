"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { SheetHeader, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cardText } from "@/components/study/parts";
import { useAddQuizAttempt, useCards, useDecks } from "@/lib/data/study";
import type { Deck, StudyCard } from "@/lib/data/types";
import { buildQuiz, type QuizQuestion } from "@/lib/domain/quiz";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

/** A multiple-choice quiz on one deck, made on this device from its cards, with no AI call. */
export function QuizSession() {
  const quiz = useUI((s) => s.quiz);
  const closeQuiz = useUI((s) => s.closeQuiz);
  return (
    <Dialog open={quiz.open} onOpenChange={(open) => !open && closeQuiz()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(true), "flex flex-col md:h-[min(88vh,640px)]")}>
        <DialogTitle className="sr-only">Quiz</DialogTitle>
        <DialogDescription className="sr-only">Questions from a deck&apos;s cards. Pick the right answer to each.</DialogDescription>
        {quiz.nonce > 0 && quiz.id && <Body key={quiz.nonce} deckId={quiz.id} onDone={closeQuiz} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ deckId, onDone }: { deckId: string; onDone: () => void }) {
  const decks = useDecks();
  const cards = useCards();
  if (decks.isPending || cards.isPending) {
    return (
      <>
        <SheetHeader title="Quiz" onClose={onDone} />
        <p className="px-5 py-6 text-[14px] text-ink-3">Loading…</p>
      </>
    );
  }
  const deck = decks.data?.find((d) => d.id === deckId);
  if (!deck) {
    return (
      <>
        <SheetHeader title="Quiz" onClose={onDone} />
        <p className="px-5 py-6 text-[14px] text-ink-3">That deck is not here any more.</p>
      </>
    );
  }
  return <Quiz deck={deck} cards={(cards.data ?? []).filter((c) => c.deck_id === deckId)} onDone={onDone} />;
}

function verdict(correct: number, total: number): string {
  if (correct === total) return "Every one right.";
  if (correct >= total * 0.8) return "Nearly there. Look over the ones you missed.";
  return "Look over the ones you missed, then try again.";
}

function Quiz({ deck, cards, onDone }: { deck: Deck; cards: StudyCard[]; onDone: () => void }) {
  // Built once when the quiz opens, so the questions stay put while it runs.
  const [questions, setQuestions] = useState<QuizQuestion[]>(() => buildQuiz(cards));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [round, setRound] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Each new question, and the score, takes the focus, so a screen reader reads it out.
  useEffect(() => {
    if (index > 0 || round > 0) headingRef.current?.focus();
  }, [index, round]);

  const q = questions[index];
  const finished = questions.length > 0 && index >= questions.length;
  const correct = results.filter(Boolean).length;

  // Each finished round's score is kept, once, for the deck's "last quiz".
  const addAttempt = useAddQuizAttempt();
  const savedRound = useRef(-1);
  useEffect(() => {
    if (!finished || savedRound.current === round) return;
    savedRound.current = round;
    addAttempt.mutate({ deckId: deck.id, correct, total: questions.length });
  }, [finished, round, correct, questions.length, deck.id, addAttempt]);

  function pick(option: string) {
    if (!q || picked !== null) return;
    setPicked(option);
    setResults((r) => [...r, option === q.answer]);
  }

  function again() {
    setQuestions(buildQuiz(cards));
    setIndex(0);
    setPicked(null);
    setResults([]);
    setRound((r) => r + 1);
  }

  return (
    <>
      <SheetHeader title={`Quiz: ${deck.title}`} onClose={onDone}>
        {q && (
          <span className="text-[12.5px] whitespace-nowrap text-ink-3 tabular pointer-coarse:text-[13.5px]">
            {index + 1} of {questions.length}
          </span>
        )}
      </SheetHeader>
      <div className="scroll-y flex min-h-0 flex-1 flex-col px-5 pt-6 pb-5">
        {questions.length === 0 ? (
          <div className="m-auto max-w-[360px] text-center">
            <h2 className="font-display text-[26px] leading-tight font-medium">Not enough cards</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-2">A quiz needs at least two cards, so there is something to choose between.</p>
            <button type="button" onClick={onDone} className={cn(primaryButton, "mt-6")}>
              Done
            </button>
          </div>
        ) : finished ? (
          <div className="m-auto w-full max-w-[440px] text-center">
            <p className="label-caps text-[10px] text-gold">Score</p>
            <h2 ref={headingRef} tabIndex={-1} data-score className="mt-2 font-display text-[44px] leading-none font-medium tabular outline-none">
              {correct} of {questions.length}
            </h2>
            <p className="mt-2 text-[14px] text-ink-2 pointer-coarse:text-[15px]">{verdict(correct, questions.length)}</p>
            {correct < questions.length && (
              <div className="mt-5 text-left">
                <p className="label-caps text-[9.5px] text-ink-3">Missed</p>
                <ul className="mt-2 space-y-2">
                  {questions
                    .filter((_, i) => !results[i])
                    .map((missed) => (
                      <li key={missed.cardId} className="rounded-md border border-line bg-panel px-3 py-2">
                        <div className={cn("text-[13px] text-ink-2 pointer-coarse:text-[14px]", cardText)}>{missed.prompt}</div>
                        <div className={cn("mt-0.5 text-[13.5px] font-medium text-ink pointer-coarse:text-[14.5px]", cardText)}>{missed.answer}</div>
                      </li>
                    ))}
                </ul>
              </div>
            )}
            <div className="mt-6 flex justify-center gap-2">
              <button type="button" onClick={again} className={quietButton}>
                Again
              </button>
              <button type="button" onClick={onDone} className={primaryButton}>
                Done
              </button>
            </div>
          </div>
        ) : q ? (
          <>
            <h2
              ref={headingRef}
              tabIndex={-1}
              data-question
              className={cn("font-display text-[22px] leading-snug font-medium outline-none md:text-[24px]", cardText)}
            >
              {q.prompt}
            </h2>
            <div role="group" aria-label="Answers" className="mt-5 flex flex-col gap-2">
              {q.options.map((option) => {
                const isAnswer = option === q.answer;
                const isPicked = option === picked;
                const shown = picked !== null;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={shown}
                    onClick={() => pick(option)}
                    data-answer={shown ? (isAnswer ? "right" : isPicked ? "picked" : "other") : undefined}
                    className={cn(
                      "flex min-h-12 items-center gap-3 rounded-md border px-3.5 py-2.5 text-left text-[14.5px] leading-snug outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-default pointer-coarse:min-h-14 pointer-coarse:text-[15.5px]",
                      !shown && "border-line-strong text-ink hover:border-ink-4 hover:bg-hover",
                      shown && isAnswer && "border-gold bg-gold-soft text-ink",
                      shown && isPicked && !isAnswer && "border-line-strong text-ink-3 line-through decoration-ink-3",
                      shown && !isPicked && !isAnswer && "border-line text-ink-3",
                    )}
                  >
                    <span className={cn("min-w-0 flex-1", cardText)}>{option}</span>
                    {shown && isAnswer && <Check className="size-4 shrink-0 text-gold" strokeWidth={2.4} />}
                    {shown && isPicked && !isAnswer && <X className="size-4 shrink-0 text-ink-3" strokeWidth={2.4} />}
                  </button>
                );
              })}
            </div>
            <p aria-live="polite" className={cn("mt-4 min-h-[21px] text-[14px] text-ink-2 pointer-coarse:text-[15px]", cardText)}>
              {picked === null ? (
                ""
              ) : picked === q.answer ? (
                "Right."
              ) : (
                <>
                  Not quite. The answer is <b className="font-medium text-ink">{q.answer}</b>.
                </>
              )}
            </p>
            {picked !== null && (
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setIndex((i) => i + 1);
                  setPicked(null);
                }}
                className={cn(primaryButton, "mt-3 h-12 w-full")}
              >
                {index === questions.length - 1 ? "See the score" : "Next"}
              </button>
            )}
          </>
        ) : null}
      </div>
    </>
  );
}
