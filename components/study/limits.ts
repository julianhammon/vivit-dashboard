// What the flashcards route takes, repeated here so the browser does not load
// the schema library (zod) just to read three numbers. limits.test.ts checks
// they agree with lib/study/cards.ts.

/** The most notes text sent at once. */
export const NOTES_TEXT_MAX = 20_000;
/** The most photo sent at once, as base64 characters. */
export const NOTES_IMAGE_MAX = 3_000_000;
/** The longest "what it is for". */
export const TOPIC_MAX = 160;
