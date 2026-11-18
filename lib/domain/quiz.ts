import type { StudyCard } from "@/lib/data/types";

// Multiple-choice quizzes built from a deck, on the device, with no AI call:
// each question is a card's front, the right answer its back, and the wrong
// answers the card's own distractors, topped up from other cards' answers.

export type QuizQuestion = { cardId: string; prompt: string; answer: string; options: string[] };

export const QUIZ_LENGTH = 10;

type QuizCard = Pick<StudyCard, "id" | "front" | "back" | "distractors">;

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Up to `count` questions, each with the answer and up to three wrong options. Cards with no wrong options to offer are left out. */
export function buildQuiz(cards: QuizCard[], count = QUIZ_LENGTH, random: () => number = Math.random): QuizQuestion[] {
  const pool = shuffle(cards, random);
  const questions: QuizQuestion[] = [];
  for (const card of pool) {
    if (questions.length >= count) break;
    const wrong: string[] = [];
    const take = (option: string) => {
      if (wrong.length < 3 && option.trim() && !same(option, card.back) && !wrong.some((w) => same(w, option))) wrong.push(option.trim());
    };
    card.distractors.forEach(take);
    shuffle(
      pool.filter((other) => other.id !== card.id).map((other) => other.back),
      random,
    ).forEach(take);
    if (wrong.length === 0) continue;
    questions.push({ cardId: card.id, prompt: card.front, answer: card.back, options: shuffle([card.back, ...wrong], random) });
  }
  return questions;
}

/** A seeded random number source, so a quiz can be rebuilt the same way. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
