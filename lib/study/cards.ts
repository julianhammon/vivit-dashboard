// Flashcards from notes: the shape Claude answers in, the request the app
// sends, and the standing instructions. Shared by the server route and the
// screen that shows the result. The answer is checked against the schema
// (structured output), so the app always gets valid cards.

import { z } from "zod";

export const GeneratedCard = z.object({
  front: z.string(),
  back: z.string(),
  distractors: z.array(z.string()),
});

export const GeneratedCards = z.object({
  deck_name: z.string(),
  cards: z.array(GeneratedCard),
  note: z.string(),
});

export type GeneratedCard = z.infer<typeof GeneratedCard>;
export type GeneratedCards = z.infer<typeof GeneratedCards>;

/** About 2.2 MB of image once decoded; photos are sent at 1600 px. */
export const MAX_NOTES_IMAGE = 3_000_000;
export const MAX_NOTES_TEXT = 20_000;
export const MAX_CARDS = 40;

export const CardsRequest = z
  .object({
    text: z.string().trim().max(MAX_NOTES_TEXT).optional(),
    image: z
      .object({
        data: z.string().min(100).max(MAX_NOTES_IMAGE),
        type: z.enum(["image/jpeg", "image/png", "image/webp"]),
      })
      .optional(),
    /** What the cards are for, like "Biology test, Thursday the 19th". */
    topic: z.string().trim().max(160).optional(),
  })
  .refine((v) => Boolean(v.text) || Boolean(v.image), { message: "Paste some notes or add a photo." });

export type CardsRequest = z.infer<typeof CardsRequest>;

/** What the route sends back: cards to look over before keeping any. */
export type CardsResult = { deck_name: string; note: string; cards: GeneratedCard[] };

export const CARDS_SYSTEM = `You write flashcards for a high-school student, from their own notes, a handout or a photo of a textbook page.

How to write them:
- Each card tests one idea: a key term, a definition, a fact, a step in a process, a formula, a date, or a cause and its effect. Cover what matters in the material; leave out trivia and anything the material does not say.
- front is a short, clear question. back is the answer: as short as it can be while still complete, from a few words to two sentences. Use the material's own terms.
- No two cards ask the same thing.
- distractors are three wrong answers to the same question, for a multiple-choice quiz: the same kind and length as the right answer, tempting to someone who half-knows the material, and plainly wrong to someone who knows it. Never a true answer, never "all of the above".
- Write about one card per idea, from 5 cards for a short note up to ${MAX_CARDS} for a long one.
- deck_name is a short name for the topic, like "Cell organelles" or "Causes of World War I".
- note is one sentence for the student: what the cards cover, or why there are none.

If there is nothing to study in it (a photo with no readable text, or text that is not study material), return no cards and say why in note. Never make up content the material does not contain.`;

const clip = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max);

/** Tidies what came back: trims and caps lengths, drops repeats and wrong answers that match the right one. */
export function tidyCards(out: GeneratedCards): CardsResult {
  const seen = new Set<string>();
  const cards = out.cards
    .map((c) => ({
      front: clip(c.front, 500),
      back: clip(c.back, 1000),
      distractors: [...new Set(c.distractors.map((d) => clip(d, 1000)).filter((d) => d && d.toLowerCase() !== c.back.trim().toLowerCase()))].slice(0, 3),
    }))
    .filter((c) => {
      const key = c.front.toLowerCase();
      if (!c.front || !c.back || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_CARDS);
  return { deck_name: clip(out.deck_name, 80) || "New deck", note: clip(out.note, 300), cards };
}
