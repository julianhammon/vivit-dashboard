// Tests at risk, for Needs attention: the plan's rule that a test or quiz
// coming up soon, with too little studying behind it, is flagged with a reason
// in words. With flashcards, "too little" means under MASTERY_FLOOR known on
// average; with none, it means nothing studied for it at all.

/** How far ahead a test can be at risk, in days. */
export const AT_RISK_DAYS = 7;
/** Below this share of its cards known, a test with flashcards is at risk. */
export const MASTERY_FLOOR = 0.6;

export type TestStudy = {
  id: string;
  /** Whole days until it: 0 is today. */
  days: number;
  /** Cards in the decks made for it. */
  cards: number;
  /** Average chance of recall across those cards, 0 to 1; null with none. */
  mastery: number | null;
  /** Whether any focus time or review went into it. */
  studied: boolean;
};

export type AtRisk = { id: string; reason: string };

/** "40% known", or "not studied yet": why a test is at risk, or null when it is not. */
export function riskReason(t: TestStudy): string | null {
  if (t.days < 0 || t.days > AT_RISK_DAYS) return null;
  if (t.cards > 0) return (t.mastery ?? 0) < MASTERY_FLOOR ? `${Math.round((t.mastery ?? 0) * 100)}% known` : null;
  return t.studied ? null : "not studied yet";
}

/** The tests at risk, soonest first, each with its reason. */
export function testsAtRisk(tests: readonly TestStudy[]): AtRisk[] {
  return [...tests]
    .sort((a, b) => a.days - b.days)
    .flatMap((t) => {
      const reason = riskReason(t);
      return reason ? [{ id: t.id, reason }] : [];
    });
}
