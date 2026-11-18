// What a call to Claude costs, worked out from the token counts the API sends
// back, so the server can keep a running total against the monthly cap.
// Shared by the server routes and their tests; no server-only imports.

/** The model behind the assistant and the flashcards. Julian's choice for Milestone 5. */
export const AI_MODEL = "claude-opus-5-5";

export type Price = { input: number; output: number; cacheWrite: number; cacheRead: number };

/** Dollars per million tokens: Anthropic's list price for Claude Opus 5.5 (checked 2026-11-17). A cache write is 1.25 times input. */
export const PRICE: Price = { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 };

/**
 * When a safety check declines a request by mistake, the API can finish it on
 * another model, which may cost more. Those calls are counted at this higher
 * rate, so the running total errs on the high side.
 */
export const FALLBACK_PRICE: Price = { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 };

export type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};

/** Dollars for one response's usage. */
export function costUsd(usage: Usage, price: Price = PRICE): number {
  const perMillion =
    usage.input_tokens * price.input +
    (usage.cache_creation_input_tokens ?? 0) * price.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * price.cacheRead +
    usage.output_tokens * price.output;
  return perMillion / 1_000_000;
}

/** The price to count a response at: the model's own, or the higher one if another model finished it. */
export function priceFor(model: string): Price {
  return model === AI_MODEL ? PRICE : FALLBACK_PRICE;
}
