import { describe, expect, it } from "vitest";
import { TOPIC_MAX } from "@/components/study/limits";
import { count, quizzable, summarize, testTopic, upcomingTests } from "@/components/study/summary";
import type { Assignment, Course, Deck, StudyCard } from "@/lib/data/types";
import { buildQuiz } from "@/lib/domain/quiz";
import { newMemory } from "@/lib/domain/memory";

const stamps = { source: "local", external_id: null, read_only: false, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z", deleted_at: null };

function exam(over: Partial<Assignment>): Assignment {
  return {
    id: over.id ?? "t",
    course_id: null,
    title: "Test",
    notes: null,
    kind: "test",
    due_date: null,
    due_time: null,
    estimate_min: null,
    status: "todo",
    completed_at: null,
    url: null,
    ...stamps,
    ...over,
  };
}

const deck = (id: string, over: Partial<Deck> = {}): Deck => ({ id, title: id, course_id: null, assignment_id: null, position: 0, ...stamps, ...over });

const card = (id: string, deckId: string, back: string, distractors: string[] = []): StudyCard => ({
  id,
  deck_id: deckId,
  front: `What is ${id}?`,
  back,
  distractors,
  position: 0,
  ...newMemory(stamps.created_at),
  ...stamps,
});

const bio: Course = { id: "bio", name: "Biology", code: "BIO", position: 0, ...stamps };

// Wednesday, November 11, 2026, mid-afternoon.
const today = new Date(2026, 10, 11, 15, 0);

describe("tests coming up", () => {
  it("lists open tests and quizzes from today to two weeks ahead, soonest first", () => {
    const list = upcomingTests(
      [
        exam({ id: "quiz", kind: "quiz", due_date: "2026-11-25" }),
        exam({ id: "today", due_date: "2026-11-11" }),
        exam({ id: "late", due_date: "2026-11-26" }),
        exam({ id: "past", due_date: "2026-11-10" }),
        exam({ id: "hw", kind: "homework", due_date: "2026-11-12" }),
        exam({ id: "done", due_date: "2026-11-12", status: "done" }),
        exam({ id: "gone", due_date: "2026-11-12", deleted_at: "2026-11-02T00:00:00Z" }),
        exam({ id: "undated" }),
      ],
      today,
    );
    expect(list.map((t) => [t.test.id, t.days])).toEqual([
      ["today", 0],
      ["quiz", 14],
    ]);
  });

  it("puts a timed test before an untimed one on the same day", () => {
    const list = upcomingTests([exam({ id: "untimed", due_date: "2026-11-13" }), exam({ id: "timed", due_date: "2026-11-13", due_time: "09:00:00" })], today);
    expect(list.map((t) => t.test.id)).toEqual(["timed", "untimed"]);
  });
});

describe("decks and the tests they are for", () => {
  const cell = exam({ id: "cell", title: "Cell test", course_id: "bio", due_date: "2026-11-13" });
  const data = {
    decks: [deck("empty", { assignment_id: "cell" }), deck("organelles", { course_id: "bio", assignment_id: "cell" }), deck("loose")],
    cards: [card("a", "organelles", "Mitochondria", ["Ribosome", "Nucleus", "Vacuole"]), card("b", "organelles", "Ribosome"), card("c", "loose", "Alone")],
    courses: [bio],
    assignments: [cell],
  };

  it("gives each deck its own cards, course and test", () => {
    const { decks } = summarize(data, today);
    const organelles = decks.find((d) => d.deck.id === "organelles");
    expect(organelles?.cards.map((c) => c.id)).toEqual(["a", "b"]);
    expect(organelles?.course?.code).toBe("BIO");
    expect(organelles?.test?.title).toBe("Cell test");
    expect(decks.map((d) => [d.deck.id, d.quizzable])).toEqual([
      ["empty", false],
      ["organelles", true],
      ["loose", false],
    ]);
  });

  it("quizzes on the first deck made for a test that a quiz can be made from", () => {
    const { tests } = summarize(data, today);
    expect(tests).toHaveLength(1);
    expect(tests[0].course?.name).toBe("Biology");
    expect(tests[0].days).toBe(2);
    expect(tests[0].decks.map((d) => d.deck.id)).toEqual(["empty", "organelles"]);
    expect(tests[0].quizDeck?.deck.id).toBe("organelles");
  });

  it("offers no quiz for a test with no deck made for it", () => {
    const { tests } = summarize({ ...data, decks: [deck("loose")] }, today);
    expect(tests[0].quizDeck).toBeUndefined();
  });
});

describe("whether a quiz can be made", () => {
  it("agrees with the quiz builder", () => {
    const cases = [
      [],
      [card("a", "d", "Alpha")],
      [card("a", "d", "Alpha", ["Beta"])],
      [card("a", "d", "Alpha", ["alpha", " "])],
      [card("a", "d", "Alpha"), card("b", "d", "Bravo")],
      [card("a", "d", "Paris"), card("b", "d", "PARIS ")],
    ];
    for (const cards of cases) expect(quizzable(cards), JSON.stringify(cards.map((c) => [c.back, c.distractors]))).toBe(buildQuiz(cards).length > 0);
  });
});

describe("what cards for a test are for", () => {
  it("names the test, its course and its day", () => {
    expect(testTopic({ title: "Cell test", due_date: "2026-11-13" }, bio)).toBe("Cell test, Biology Fri, Nov 13");
    expect(testTopic({ title: "Cell test", due_date: "2026-11-13" }, undefined)).toBe("Cell test, Fri, Nov 13");
    expect(testTopic({ title: "Cell test", due_date: null }, undefined)).toBe("Cell test");
  });

  it("fits what the flashcards route takes", () => {
    expect(testTopic({ title: "A".repeat(300), due_date: "2026-11-13" }, bio)).toHaveLength(TOPIC_MAX);
  });
});

describe("counting", () => {
  it("says one card or several cards", () => {
    expect(count(1, "card")).toBe("1 card");
    expect(count(0, "card")).toBe("0 cards");
    expect(count(3, "deck")).toBe("3 decks");
  });
});
