import { fsrs, type Card as FsrsCard, type FSRS, type State } from "ts-fsrs";
import type { CardState, Grade, MemoryState, StudyCard } from "@/lib/data/types";

import { newMemory } from "@/lib/domain/memory";

export { newMemory };

// Spaced repetition with FSRS (ts-fsrs). Each card keeps a memory state;
// answering Again, Hard, Good or Easy moves it, and FSRS picks the moment the
// chance of remembering it falls to RETENTION. Mastery is that chance of
// recall, averaged over a deck's cards: a new card counts as zero.

/** The chance of recall FSRS aims to review at. */
export const RETENTION = 0.9;

export const GRADES: { grade: Grade; label: string; key: string }[] = [
  { grade: 1, label: "Again", key: "1" },
  { grade: 2, label: "Hard", key: "2" },
  { grade: 3, label: "Good", key: "3" },
  { grade: 4, label: "Easy", key: "4" },
];

let shared: FSRS | null = null;

/** The scheduler. Fuzz spreads reviews over nearby days so a batch learned together does not all come due together. */
export function scheduler(fuzz = true): FSRS {
  if (!fuzz) return fsrs({ request_retention: RETENTION, maximum_interval: 365, enable_fuzz: false, enable_short_term: true });
  shared ??= fsrs({ request_retention: RETENTION, maximum_interval: 365, enable_fuzz: true, enable_short_term: true });
  return shared;
}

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

/**
 * A card's memory, or a new card's when what is stored is not one (a card
 * saved without it, or with a state FSRS does not know). A bad record must
 * never break a page; at worst the card is asked again as new.
 */
export function validMemory(m: Partial<MemoryState> & { created_at?: string }): MemoryState {
  const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  const valid =
    (m.state === 0 || m.state === 1 || m.state === 2 || m.state === 3) &&
    typeof m.due === "string" &&
    Number.isFinite(Date.parse(m.due)) &&
    [m.stability, m.difficulty, m.elapsed_days, m.scheduled_days, m.learning_steps, m.reps, m.lapses].every(ok);
  return valid ? memoryOf(m as MemoryState) : newMemory(m.created_at ?? new Date(0).toISOString());
}

function toFsrs(raw: MemoryState): FsrsCard {
  const m = validMemory(raw);
  return {
    due: new Date(m.due),
    stability: Number(m.stability),
    difficulty: Number(m.difficulty),
    elapsed_days: m.elapsed_days,
    scheduled_days: m.scheduled_days,
    learning_steps: m.learning_steps,
    reps: m.reps,
    lapses: m.lapses,
    state: m.state as unknown as State,
    last_review: m.last_review ? new Date(m.last_review) : undefined,
  };
}

function fromFsrs(c: FsrsCard): MemoryState {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as unknown as CardState,
    last_review: c.last_review ? c.last_review.toISOString() : null,
  };
}

/** The memory state after answering. */
export function rate(m: MemoryState, grade: Grade, now: Date, fsrsScheduler: FSRS = scheduler()): MemoryState {
  return fromFsrs(fsrsScheduler.next(toFsrs(m), now, grade).card);
}

/** "1m", "10m", "3h", "1d", "6d", "3w", "4mo", "1y": how long until a card comes back. */
export function intervalLabel(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.round(days / 7)}w`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${Math.round((days / 365) * 10) / 10}y`.replace(".0y", "y");
}

/** When each answer would bring the card back, for the labels on the buttons. */
export function preview(m: MemoryState, now: Date, fsrsScheduler: FSRS = scheduler()): Record<Grade, string> {
  const options = fsrsScheduler.repeat(toFsrs(m), now);
  const label = (g: Grade) => intervalLabel(options[g].card.due.getTime() - now.getTime());
  return { 1: label(1), 2: label(2), 3: label(3), 4: label(4) };
}

/** Due now. A card never studied always is, whatever its clock says, and so is one whose memory is not readable. */
export function isDue(m: Pick<MemoryState, "due" | "state">, now: Date): boolean {
  const due = Date.parse(m.due);
  return m.state === 0 || !Number.isFinite(due) || !(m.state === 1 || m.state === 2 || m.state === 3) || due <= now.getTime();
}

/** The chance of recalling it now, 0 to 1. A card never reviewed counts as 0. */
export function recall(raw: MemoryState, now: Date): number {
  const m = validMemory(raw);
  if (m.reps === 0 || m.state === 0) return 0;
  const r = scheduler().get_retrievability(toFsrs(m), now, false);
  return Number.isFinite(r) ? Math.min(1, Math.max(0, r)) : 0;
}

/** Average chance of recall across cards at a moment, 0 to 1. Null with no cards. */
export function mastery(cards: MemoryState[], at: Date): number | null {
  if (cards.length === 0) return null;
  return cards.reduce((sum, c) => sum + recall(c, at), 0) / cards.length;
}

/**
 * The order a review goes in: cards being learned first (soonest due), then
 * reviews (most overdue first), then new cards in the order they were made.
 */
export function reviewQueue<T extends StudyCard>(cards: T[], now: Date): T[] {
  const due = cards.filter((c) => !c.deleted_at && isDue(c, now));
  const rank = (c: T) => (c.state === 1 || c.state === 3 ? 0 : c.state === 2 ? 1 : 2);
  return due.sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? a.created_at.localeCompare(b.created_at) : a.due.localeCompare(b.due)));
}

/** "72%". */
export function percent(value: number | null): string {
  return value === null ? "–" : `${Math.round(value * 100)}%`;
}
