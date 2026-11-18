import { TOPIC_MAX } from "@/components/study/limits";
import type { Assignment, Course, Deck, QuizAttempt, StudyCard } from "@/lib/data/types";
import { formatShortDate } from "@/lib/dates";
import { isTest } from "@/lib/domain/calendar";
import { daysBetween, fromISODate } from "@/lib/domain/local-date";
import { isDue, mastery } from "@/lib/domain/srs";

// What the Study page shows, worked out from the saved data: each deck with
// its cards, course and test, and the tests coming up with the decks made for
// them. Plain functions, so they are tested without a browser.

/** How far ahead "Tests coming up" looks, in days. */
export const TEST_WINDOW_DAYS = 14;

type QuizCard = Pick<StudyCard, "id" | "back" | "distractors">;

export type DeckSummary = {
  deck: Deck;
  cards: StudyCard[];
  course: Course | undefined;
  test: Assignment | undefined;
  /** Whether a multiple-choice quiz can be made from its cards. */
  quizzable: boolean;
  /** Cards due for review now. */
  due: number;
  /** Average chance of recall across its cards, 0 to 1; null with no cards. */
  mastery: number | null;
  /** The last quiz taken on it. */
  lastQuiz: QuizAttempt | undefined;
};

export type TestSummary = {
  test: Assignment;
  course: Course | undefined;
  /** Whole days until it: 0 is today. */
  days: number;
  /** Decks made for it. */
  decks: DeckSummary[];
  /** The deck "Quiz me" opens: the first one made for it that a quiz can be made from. */
  quizDeck: DeckSummary | undefined;
  /** Cards in its decks, how many are due, and how well they are known (null with none). */
  cards: number;
  due: number;
  mastery: number | null;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Whether a quiz can be made from these cards: at least one card has a wrong
 * answer to offer, its own or another card's answer. The same rule buildQuiz
 * uses to leave a card out.
 */
export function quizzable(cards: readonly QuizCard[]): boolean {
  const offers = (card: QuizCard, option: string) => option.trim() !== "" && !same(option, card.back);
  return cards.some(
    (card) => card.distractors.some((d) => offers(card, d)) || cards.some((other) => other.id !== card.id && offers(card, other.back)),
  );
}

/** Tests and quizzes not done, due from today to `window` days ahead, soonest first. */
export function upcomingTests(assignments: readonly Assignment[], today: Date, window = TEST_WINDOW_DAYS): { test: Assignment; days: number }[] {
  return assignments
    .filter((a) => !a.deleted_at && isTest(a) && a.status !== "done" && a.due_date)
    .map((test) => ({ test, days: daysBetween(today, fromISODate(test.due_date as string)) }))
    .filter((t) => t.days >= 0 && t.days <= window)
    .sort(
      (a, b) =>
        a.days - b.days || (a.test.due_time ?? "99").localeCompare(b.test.due_time ?? "99") || a.test.title.localeCompare(b.test.title),
    );
}

export type StudyData = {
  decks: readonly Deck[];
  cards: readonly StudyCard[];
  courses: readonly Course[];
  assignments: readonly Assignment[];
  quizzes?: readonly QuizAttempt[];
};

/**
 * Every deck with its cards, course, test, what is due and how well it is
 * known, and the tests coming up with their decks. `today` is the start of the
 * student's day; `now` is the moment for what is due (the start of the day
 * when not given).
 */
export function summarize(
  { decks, cards, courses, assignments, quizzes = [] }: StudyData,
  today: Date,
  now: Date = today,
): { decks: DeckSummary[]; tests: TestSummary[]; due: number } {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const assignmentById = new Map(assignments.map((a) => [a.id, a]));
  const cardsByDeck = new Map<string, StudyCard[]>();
  for (const card of cards) {
    const list = cardsByDeck.get(card.deck_id);
    if (list) list.push(card);
    else cardsByDeck.set(card.deck_id, [card]);
  }

  const deckSummaries: DeckSummary[] = decks.map((deck) => {
    const own = cardsByDeck.get(deck.id) ?? [];
    return {
      deck,
      cards: own,
      course: deck.course_id ? courseById.get(deck.course_id) : undefined,
      test: deck.assignment_id ? assignmentById.get(deck.assignment_id) : undefined,
      quizzable: quizzable(own),
      due: own.filter((c) => isDue(c, now)).length,
      mastery: mastery(own, now),
      lastQuiz: quizzes.filter((q) => q.deck_id === deck.id).at(-1),
    };
  });

  const tests: TestSummary[] = upcomingTests(assignments, today).map(({ test, days }) => {
    const linked = deckSummaries.filter((d) => d.deck.assignment_id === test.id);
    const own = linked.flatMap((d) => d.cards);
    return {
      test,
      course: test.course_id ? courseById.get(test.course_id) : undefined,
      days,
      decks: linked,
      quizDeck: linked.find((d) => d.quizzable),
      cards: own.length,
      due: own.filter((c) => isDue(c, now)).length,
      mastery: mastery(own, now),
    };
  });

  return { decks: deckSummaries, tests, due: deckSummaries.reduce((n, d) => n + d.due, 0) };
}

/** What cards for a test are for, as the AI is told: "Cell test, Biology Thu, Nov 19". */
export function testTopic(test: Pick<Assignment, "title" | "due_date">, course: Pick<Course, "name"> | undefined): string {
  const when = [course?.name, test.due_date ? formatShortDate(fromISODate(test.due_date)) : null].filter(Boolean).join(" ");
  return (when ? `${test.title}, ${when}` : test.title).slice(0, TOPIC_MAX);
}

/** "1 card", "4 cards". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
