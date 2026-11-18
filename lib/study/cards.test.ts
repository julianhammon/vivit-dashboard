import { describe, expect, it } from "vitest";
import { MAX_CARDS, tidyCards } from "@/lib/study/cards";

const card = (front: string, back: string, distractors: string[] = ["A", "B", "C"]) => ({ front, back, distractors });

describe("tidying the cards that come back", () => {
  it("drops repeated questions and empty cards", () => {
    const out = tidyCards({
      deck_name: "Cells",
      note: "",
      cards: [card("What is ATP?", "Energy"), card("what is atp? ", "Energy again"), card("", "No front"), card("No back", "  ")],
    });
    expect(out.cards.map((c) => c.front)).toEqual(["What is ATP?"]);
  });

  it("removes a wrong answer that is really the right one, and keeps at most three", () => {
    const out = tidyCards({ deck_name: "x", note: "", cards: [card("Q", "Mitochondria", ["mitochondria", "Ribosome", "Nucleus", "Golgi", "Lysosome"])] });
    expect(out.cards[0].distractors).toEqual(["Ribosome", "Nucleus", "Golgi"]);
  });

  it("gives an unnamed deck a name and caps the number of cards", () => {
    const many = Array.from({ length: MAX_CARDS + 5 }, (_, i) => card(`Q${i}`, `A${i}`));
    const out = tidyCards({ deck_name: "  ", note: "Fine", cards: many });
    expect(out.deck_name).toBe("New deck");
    expect(out.cards).toHaveLength(MAX_CARDS);
  });
});
