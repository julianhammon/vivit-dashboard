"use client";

import { ListChecks, RotateCcw, Sparkles } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { AddFab } from "@/components/common/add-fab";
import { Card, Skeleton } from "@/components/common/card";
import { MasteryBar, chipButton, primaryButton } from "@/components/common/sheet";
import { ViewFrame } from "@/components/common/view-frame";
import { FocusCard } from "@/components/study/focus-card";
import { CourseCode } from "@/components/study/parts";
import { count, summarize, testTopic, type DeckSummary, type TestSummary } from "@/components/study/summary";
import { useAssignments } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import { useCards, useDecks, useQuizAttempts } from "@/lib/data/study";
import { KIND_LABEL } from "@/lib/data/types";
import { formatShortDate, startOfDay } from "@/lib/dates";
import { fromISODate } from "@/lib/domain/local-date";
import { percent } from "@/lib/domain/srs";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** Study Arena: what is due for review, the focus timer, the tests coming up and how well each is known, and the decks. */
export function StudyView() {
  const now = useNow();
  const decks = useDecks();
  const cards = useCards();
  const courses = useCourses();
  const assignments = useAssignments();
  const quizzes = useQuizAttempts();
  const openNotes = useUI((s) => s.openNotes);
  const openReview = useUI((s) => s.openReview);

  const ready = Boolean(now) && !decks.isPending && !cards.isPending && !courses.isPending && !assignments.isPending;
  const study =
    ready && now
      ? summarize(
          { decks: decks.data ?? [], cards: cards.data ?? [], courses: courses.data ?? [], assignments: assignments.data ?? [], quizzes: quizzes.data ?? [] },
          startOfDay(now),
          now,
        )
      : null;

  // The next test with flashcards, and how well they are known.
  const nextTest = study?.tests.find((t) => t.cards > 0);
  let lede: React.ReactNode = " ";
  if (study) {
    if (study.decks.length === 0) lede = "Turn your notes into flashcards, then quiz yourself on them.";
    else {
      const due = study.due > 0 ? <b className="font-medium text-ink">{count(study.due, "card")} to review.</b> : <b className="font-medium text-ink">Nothing to review right now.</b>;
      const test = nextTest ? ` ${nextTest.test.title} ${nextTest.days === 0 ? "is today" : `in ${count(nextTest.days, "day")}`}, ${percent(nextTest.mastery)} known.` : "";
      lede = (
        <>
          {due}
          {test}
        </>
      );
    }
  }

  return (
    <ViewFrame
      view="study"
      actions={
        <>
          {study && study.due > 0 && (
            <ActionButton tone="gold" onClick={() => openReview(null)}>
              <RotateCcw />
              Review {study.due}
            </ActionButton>
          )}
          <ActionButton tone={study && study.due > 0 ? undefined : "gold"} onClick={() => openNotes()}>
            <Sparkles />
            Make flashcards
          </ActionButton>
        </>
      }
    >
      <p className="label-caps text-[10.5px] tracking-[0.17em] text-gold">Study Arena</p>
      <h1 className="mt-2 font-display text-[34px] leading-[1.08] font-medium md:text-[38px]">Study</h1>
      <p className="mt-2 min-h-[21px] text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">{lede}</p>

      {!study ? (
        <div className="mt-[18px] space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <>
          {study.due > 0 && <ReviewBanner due={study.due} onReview={() => openReview(null)} />}
          <FocusCard />
          {study.decks.length === 0 && <GettingStarted onMake={() => openNotes()} />}
          <TestsCard tests={study.tests} />
          {study.decks.length > 0 && (
            <section aria-label="Decks" className="mt-8">
              <h2 className="font-display text-[26px] leading-none font-medium">Decks</h2>
              <ul className="mt-3 grid grid-cols-1 gap-3 @[540px]:grid-cols-2 @[860px]:grid-cols-3">
                {study.decks.map((d) => (
                  <DeckTile key={d.deck.id} d={d} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <AddFab label="Make flashcards" onClick={() => openNotes()} />
    </ViewFrame>
  );
}

/** Cards due for review, with the button that starts it: on a phone the header's actions are out of sight. */
function ReviewBanner({ due, onReview }: { due: number; onReview: () => void }) {
  return (
    <section className="mt-[18px] flex items-center gap-3 rounded-lg border border-gold-line bg-gold/[0.045] px-3.5 py-3" data-review-banner>
      <RotateCcw className="size-[18px] shrink-0 text-gold" strokeWidth={1.8} />
      <p className="min-w-0 flex-1 text-[13.5px] leading-snug text-ink pointer-coarse:text-[15px]">
        <b className="font-medium">{count(due, "card")}</b> {due === 1 ? "is" : "are"} due for review. Spaced repetition brings each back just before you would forget it.
      </p>
      <button type="button" onClick={onReview} className={cn(primaryButton, "shrink-0")}>
        Review
      </button>
    </section>
  );
}

function GettingStarted({ onMake }: { onMake: () => void }) {
  return (
    <section className="mt-6 rounded-lg border border-line bg-panel px-5 py-7 md:px-8">
      <p className="label-caps text-gold">Getting started</p>
      <h2 className="mt-2 font-display text-[24px] leading-tight font-medium">Flashcards from your own notes.</h2>
      <p className="mt-2 max-w-[500px] text-[14.5px] leading-relaxed text-ink-2 pointer-coarse:text-[15.5px]">
        Paste your notes or add a photo of a page. Claude writes a card for each idea. You look them over, keep the ones you want, and quiz yourself before
        the test.
      </p>
      <button type="button" onClick={onMake} className={cn(primaryButton, "mt-5")}>
        <Sparkles className="size-4" strokeWidth={1.8} />
        Make flashcards
      </button>
    </section>
  );
}

function TestsCard({ tests }: { tests: TestSummary[] }) {
  return (
    <Card title="Tests coming up" className="mt-[18px]" aside={<span className="ml-auto text-[11.5px] text-ink-3">Next two weeks</span>}>
      {tests.length === 0 ? (
        <p className="px-3.5 py-3 text-[13px] leading-snug text-ink-3 pointer-coarse:text-[14px]">
          No tests or quizzes in the next two weeks. Add one as homework with its type set to Test or Quiz, and it shows here.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {tests.map((t) => (
            <TestRow key={t.test.id} t={t} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function TestRow({ t }: { t: TestSummary }) {
  const openNotes = useUI((s) => s.openNotes);
  const openQuiz = useUI((s) => s.openQuiz);
  const { test, course, days, quizDeck, cards, mastery } = t;
  const meta = [course?.name, KIND_LABEL[test.kind], formatShortDate(fromISODate(test.due_date as string)), cards > 0 ? count(cards, "card") : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <li
      data-upcoming={test.title}
      className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3.5 py-2.5 @[520px]:grid-cols-[56px_minmax(0,1fr)_auto]"
    >
      <span className="row-span-2 self-stretch border-r border-line pr-3 text-center @[520px]:row-span-1">
        <span className="flex h-full flex-col items-center justify-center">
          {days === 0 ? (
            <b className="text-[12.5px] leading-tight font-semibold text-gold">Today</b>
          ) : (
            <>
              <b className="font-display text-[24px] leading-none font-semibold text-gold tabular">{days}</b>
              <span className="label-caps text-[8.5px] text-ink-3">{days === 1 ? "day" : "days"}</span>
            </>
          )}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13.5px] text-ink pointer-coarse:text-[15px]">{test.title}</span>
        <span className="block truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{meta}</span>
        {cards > 0 && (
          <span className="mt-1.5 flex items-center gap-2" data-mastery={percent(mastery)}>
            <MasteryBar value={mastery} className="max-w-[160px] flex-1" />
            <span className="text-[11.5px] text-ink-2 tabular pointer-coarse:text-[12.5px]">{percent(mastery)} known</span>
          </span>
        )}
      </span>
      <span className="col-start-2 @[520px]:col-start-3">
        {quizDeck ? (
          <button
            type="button"
            onClick={() => openQuiz(quizDeck.deck.id)}
            aria-label={`Quiz me on ${test.title}`}
            className={cn(chipButton, "border-gold-line text-gold hover:bg-gold-soft")}
          >
            <ListChecks className="size-3.5" strokeWidth={1.9} />
            Quiz me
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openNotes({ topic: testTopic(test, course), assignmentId: test.id })}
            aria-label={`Make flashcards for ${test.title}`}
            className={cn(chipButton, "border-line-strong text-ink-2 hover:border-ink-4 hover:text-ink")}
          >
            <Sparkles className="size-3.5" strokeWidth={1.8} />
            Make flashcards
          </button>
        )}
      </span>
    </li>
  );
}

function DeckTile({ d }: { d: DeckSummary }) {
  const openDeck = useUI((s) => s.openDeck);
  const openQuiz = useUI((s) => s.openQuiz);
  const openReview = useUI((s) => s.openReview);
  const { deck, cards, course, test, due, mastery, lastQuiz } = d;
  return (
    <li data-deck={deck.title} className="flex min-w-0 flex-col rounded-lg border border-line bg-panel">
      <button
        type="button"
        onClick={() => openDeck(deck.id)}
        className="block w-full min-w-0 flex-1 rounded-t-lg px-3.5 pt-3 pb-2.5 text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:ring-inset"
      >
        <span className="block truncate font-display text-[18px] leading-tight font-medium">{deck.title}</span>
        {(course || test) && (
          <span className="mt-1.5 flex min-w-0 items-center gap-[7px] text-[12px] text-ink-3 pointer-coarse:text-[13px]">
            {course && <CourseCode code={course.code} />}
            {test && (
              <span className="truncate">
                For {test.title}
                {test.due_date ? `, ${formatShortDate(fromISODate(test.due_date))}` : ""}
              </span>
            )}
          </span>
        )}
      </button>
      {cards.length > 0 && (
        <div className="flex items-center gap-2 px-3.5 pb-2.5" data-mastery={percent(mastery)}>
          <MasteryBar value={mastery} className="flex-1" />
          <span className="shrink-0 text-[11.5px] text-ink-3 tabular pointer-coarse:text-[12.5px]">
            {percent(mastery)} known{lastQuiz ? ` · last quiz ${lastQuiz.correct}/${lastQuiz.total}` : ""}
          </span>
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-line py-2 pr-2.5 pl-3.5">
        <span className="text-[12.5px] text-ink-2 tabular pointer-coarse:text-[13.5px]">
          {count(cards.length, "card")}
          {due > 0 && <span className="text-gold"> · {due} due</span>}
        </span>
        {due > 0 && (
          <button
            type="button"
            onClick={() => openReview(deck.id)}
            aria-label={`Review ${deck.title}`}
            className={cn(chipButton, "ml-auto border-gold bg-gold text-black hover:opacity-90")}
          >
            <RotateCcw className="size-3.5" strokeWidth={1.9} />
            Review
          </button>
        )}
        <button
          type="button"
          disabled={!d.quizzable}
          onClick={() => openQuiz(deck.id)}
          aria-label={`Quiz on ${deck.title}`}
          className={cn(chipButton, due > 0 ? "" : "ml-auto", "border-gold-line text-gold hover:bg-gold-soft disabled:border-line disabled:text-ink-4 disabled:hover:bg-transparent")}
        >
          <ListChecks className="size-3.5" strokeWidth={1.9} />
          Quiz
        </button>
      </div>
    </li>
  );
}
