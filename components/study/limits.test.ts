import { describe, expect, it } from "vitest";
import { NOTES_IMAGE_MAX, NOTES_TEXT_MAX, TOPIC_MAX } from "@/components/study/limits";
import { CardsRequest, MAX_NOTES_IMAGE, MAX_NOTES_TEXT } from "@/lib/study/cards";

describe("the notes panel's limits", () => {
  it("are the flashcards route's own", () => {
    expect(NOTES_TEXT_MAX).toBe(MAX_NOTES_TEXT);
    expect(NOTES_IMAGE_MAX).toBe(MAX_NOTES_IMAGE);
    expect(CardsRequest.safeParse({ text: "notes", topic: "x".repeat(TOPIC_MAX) }).success).toBe(true);
    expect(CardsRequest.safeParse({ text: "notes", topic: "x".repeat(TOPIC_MAX + 1) }).success).toBe(false);
  });
});
