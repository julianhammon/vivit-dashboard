import { describe, expect, it } from "vitest";
import { buildQuiz, seeded } from "@/lib/domain/quiz";

const card = (id: string, back: string, distractors: string[] = []) => ({ id, front: `What is ${id}?`, back, distractors });

describe("building a quiz", () => {
  it("asks each card's front with its answer among the options", () => {
    const quiz = buildQuiz([card("a", "Alpha", ["Beta", "Gamma", "Delta"]), card("b", "Bravo", ["X", "Y", "Z"])], 10, seeded(1));
    expect(quiz).toHaveLength(2);
    for (const q of quiz) {
      expect(q.options).toContain(q.answer);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
    }
  });

  it("borrows other cards' answers when a card has no wrong answers of its own", () => {
    const quiz = buildQuiz([card("a", "Alpha"), card("b", "Bravo"), card("c", "Charlie")], 10, seeded(2));
    const a = quiz.find((q) => q.cardId === "a");
    expect(a?.options.sort()).toEqual(["Alpha", "Bravo", "Charlie"]);
  });

  it("never offers the right answer twice, even in another case", () => {
    const quiz = buildQuiz([card("a", "Paris", ["paris", "Lyon"]), card("b", "PARIS")], 10, seeded(3));
    const a = quiz.find((q) => q.cardId === "a");
    expect(a?.options.filter((o) => o.toLowerCase() === "paris")).toHaveLength(1);
  });

  it("leaves out a card with nothing to choose between, and stops at the length asked", () => {
    expect(buildQuiz([card("a", "Alpha")], 10, seeded(4))).toHaveLength(0);
    const many = Array.from({ length: 30 }, (_, i) => card(`c${i}`, `Answer ${i}`));
    expect(buildQuiz(many, 10, seeded(5))).toHaveLength(10);
  });

  it("builds the same quiz from the same seed", () => {
    const deck = Array.from({ length: 8 }, (_, i) => card(`c${i}`, `Answer ${i}`));
    expect(buildQuiz(deck, 5, seeded(9))).toEqual(buildQuiz(deck, 5, seeded(9)));
  });
});
