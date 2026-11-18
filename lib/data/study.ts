"use client";

import { toast } from "sonner";
import { db, newRecord, now, saver, useLive } from "@/lib/data/db";
import type { Deck, StudyCard } from "@/lib/data/types";

// Flashcard decks and their cards, saved on this device. Removing either
// marks it deleted rather than erasing it, like everything else.

/** Decks not removed, in their order. */
export function useDecks() {
  return useLive(async () => {
    const rows = await db.decks.filter((d) => !d.deleted_at).toArray();
    return rows.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  });
}

/** Every card not removed, in each deck's order. Cards of a removed deck are left out. */
export function useCards() {
  return useLive(async () => {
    const decks = new Set((await db.decks.filter((d) => !d.deleted_at).toArray()).map((d) => d.id));
    const rows = await db.cards.filter((c) => !c.deleted_at && decks.has(c.deck_id)).toArray();
    return rows.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  });
}

export type NewCard = Pick<StudyCard, "front" | "back" | "distractors">;
export type DeckDraft = Pick<Deck, "id" | "title" | "course_id" | "assignment_id">;

function cardRows(deckId: string, cards: NewCard[], from: number, stamp: string): StudyCard[] {
  return cards.map((c, i) => ({
    id: crypto.randomUUID(),
    deck_id: deckId,
    front: c.front,
    back: c.back,
    distractors: c.distractors.slice(0, 3),
    position: from + i,
    ...newRecord(stamp),
  }));
}

/** Saves a new deck and its cards together. */
export function useAddDeck() {
  return saver(async ({ deck, cards }: { deck: DeckDraft; cards: NewCard[] }) => {
    const stamp = now();
    await db.transaction("rw", db.decks, db.cards, async () => {
      const position = await db.decks.count();
      await db.decks.add({ ...deck, position, ...newRecord(stamp) });
      await db.cards.bulkAdd(cardRows(deck.id, cards, 0, stamp));
    });
  }, "Could not save the cards");
}

/** Adds cards to the end of a deck. */
export function useAddCards() {
  return saver(async ({ deckId, cards }: { deckId: string; cards: NewCard[] }) => {
    const stamp = now();
    await db.transaction("rw", db.cards, async () => {
      const last = await db.cards.where("deck_id").equals(deckId).count();
      await db.cards.bulkAdd(cardRows(deckId, cards, last, stamp));
    });
  }, "Could not save the cards");
}

export type DeckPatch = Partial<Pick<Deck, "title" | "course_id" | "assignment_id" | "position" | "deleted_at">>;

export function useUpdateDeck() {
  return saver(async ({ id, patch }: { id: string; patch: DeckPatch }) => {
    await db.decks.update(id, { ...patch, updated_at: now() });
  }, "Could not save the deck");
}

/** Removes a deck, with a few seconds to undo. */
export function useRemoveDeck() {
  const update = useUpdateDeck();
  return (deck: Deck) => {
    update.mutate({ id: deck.id, patch: { deleted_at: now() } });
    toast(`Removed “${deck.title}”`, { action: { label: "Undo", onClick: () => update.mutate({ id: deck.id, patch: { deleted_at: null } }) } });
  };
}

export type CardPatch = Partial<Pick<StudyCard, "front" | "back" | "distractors" | "position" | "deleted_at">>;

export function useUpdateCard() {
  return saver(async ({ id, patch }: { id: string; patch: CardPatch }) => {
    await db.cards.update(id, { ...patch, updated_at: now() });
  }, "Could not save the card");
}

/** Removes a card, with a few seconds to undo. */
export function useRemoveCard() {
  const update = useUpdateCard();
  return (card: StudyCard) => {
    update.mutate({ id: card.id, patch: { deleted_at: now() } });
    toast("Card removed", { action: { label: "Undo", onClick: () => update.mutate({ id: card.id, patch: { deleted_at: null } }) } });
  };
}
