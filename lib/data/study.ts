"use client";

import { toast } from "sonner";
import { db, newRecord, now, saver, useLive } from "@/lib/data/db";
import type { CardReview, Deck, FocusSession, Grade, MemoryState, StudyCard } from "@/lib/data/types";
import { newMemory } from "@/lib/domain/memory";

// Flashcard decks and their cards, the reviews that schedule them, focus
// sessions and quiz scores, saved on this device. Removing a deck or card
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
    ...newMemory(stamp),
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

// ── Reviews ────────────────────────────────────────────────────────────────

/** The fields of a card that make up its memory. */
export function memoryOf(card: MemoryState): MemoryState {
  return {
    due: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review,
  };
}

/** Every answer given in a review, oldest first. */
export function useReviews() {
  return useLive(async () => {
    const rows = await db.card_reviews.filter((r) => !r.deleted_at).toArray();
    return rows.sort((a, b) => a.reviewed_at.localeCompare(b.reviewed_at));
  });
}

/**
 * Saves an answer: the card's new memory and the review, together. Returns
 * the review, which holds the memory before, so the answer can be taken back.
 */
export function useReviewCard() {
  const save = saver(async ({ card, review, after }: { card: StudyCard; review: CardReview; after: MemoryState }) => {
    await db.transaction("rw", db.cards, db.card_reviews, async () => {
      await db.cards.update(card.id, { ...after, updated_at: review.reviewed_at });
      await db.card_reviews.add(review);
    });
  }, "Could not save that answer");
  return (card: StudyCard, grade: Grade, after: MemoryState, at = new Date()): CardReview => {
    const stamp = at.toISOString();
    const review: CardReview = { id: crypto.randomUUID(), card_id: card.id, deck_id: card.deck_id, rating: grade, reviewed_at: stamp, before: memoryOf(card), ...newRecord(stamp) };
    save.mutate({ card, review, after });
    return review;
  };
}

/** Takes back an answer: the card's memory as it was, and the review marked deleted. */
export function useUndoReview() {
  const save = saver(async (review: CardReview) => {
    const stamp = now();
    await db.transaction("rw", db.cards, db.card_reviews, async () => {
      await db.cards.update(review.card_id, { ...review.before, updated_at: stamp });
      await db.card_reviews.update(review.id, { deleted_at: stamp, updated_at: stamp });
    });
  }, "Could not take that answer back");
  return (review: CardReview) => save.mutate(review);
}

// ── Focus ──────────────────────────────────────────────────────────────────

/** Focus sessions and breaks from the last 30 days, oldest first. */
export function useFocusSessions() {
  return useLive(async () => {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const rows = await db.focus_sessions.where("started_at").aboveOrEqual(since).filter((s) => !s.deleted_at).toArray();
    return rows.sort((a, b) => a.started_at.localeCompare(b.started_at));
  });
}

/** A start time on a whole second, so a countdown reads cleanly. */
export function wholeSecond(at: Date): string {
  return new Date(Math.floor(at.getTime() / 1000) * 1000).toISOString();
}

export type FocusDraft = Pick<FocusSession, "kind" | "minutes" | "label" | "assignment_id" | "deck_id">;

/** Starts a focus session or a break, ending any that is still running. */
export function useStartFocus() {
  return saver(async (draft: FocusDraft & { id: string; at: Date }) => {
    const stamp = now();
    const started = wholeSecond(draft.at);
    await db.transaction("rw", db.focus_sessions, async () => {
      const running = await db.focus_sessions.filter((s) => !s.deleted_at && !s.stopped_at && Date.parse(s.started_at) + s.minutes * 60_000 > draft.at.getTime()).toArray();
      for (const s of running) await db.focus_sessions.update(s.id, { stopped_at: started, updated_at: stamp });
      const { id, kind, minutes, label, assignment_id, deck_id } = draft;
      await db.focus_sessions.add({ id, kind, minutes, label, assignment_id, deck_id, started_at: started, stopped_at: null, ...newRecord(stamp) });
    });
  }, "Could not start the timer");
}

/** Stops a session early, or adds minutes to it. */
export function useUpdateFocus() {
  return saver(async ({ id, patch }: { id: string; patch: Partial<Pick<FocusSession, "stopped_at" | "minutes">> }) => {
    await db.focus_sessions.update(id, { ...patch, updated_at: now() });
  }, "Could not change the timer");
}

// ── Quiz scores ────────────────────────────────────────────────────────────

/** Every quiz finished, oldest first. */
export function useQuizAttempts() {
  return useLive(async () => {
    const rows = await db.quiz_attempts.filter((q) => !q.deleted_at).toArray();
    return rows.sort((a, b) => a.taken_at.localeCompare(b.taken_at));
  });
}

export function useAddQuizAttempt() {
  return saver(async ({ deckId, correct, total }: { deckId: string; correct: number; total: number }) => {
    const stamp = now();
    await db.quiz_attempts.add({ id: crypto.randomUUID(), deck_id: deckId, correct, total, taken_at: stamp, ...newRecord(stamp) });
  }, "Could not save the score");
}
