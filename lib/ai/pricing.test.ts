import { describe, expect, it } from "vitest";
import { AI_MODEL, FALLBACK_PRICE, PRICE, costUsd, priceFor } from "@/lib/ai/pricing";

describe("what a response costs", () => {
  it("counts input and output at the model's price", () => {
    // 1,000 in at $4 per million, 500 out at $20 per million.
    expect(costUsd({ input_tokens: 1000, output_tokens: 500 })).toBeCloseTo(0.004 + 0.01, 10);
  });

  it("counts cache writes at 1.25 times input and cache reads at a twentieth", () => {
    const usd = costUsd({ input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000 });
    expect(usd).toBeCloseTo(PRICE.cacheWrite + PRICE.cacheRead, 10);
    expect(PRICE.cacheWrite).toBe(PRICE.input * 1.25);
  });

  it("counts cache writes kept for an hour at twice input", () => {
    const usd = costUsd({
      input_tokens: 0,
      output_tokens: 0,
      cache_creation_input_tokens: 3_000_000,
      cache_creation: { ephemeral_5m_input_tokens: 1_000_000, ephemeral_1h_input_tokens: 2_000_000 },
    });
    expect(usd).toBeCloseTo(PRICE.cacheWrite + 2 * PRICE.cacheWrite1h, 10);
    expect(PRICE.cacheWrite1h).toBe(PRICE.input * 2);
  });

  it("errs high when another model finished the answer", () => {
    expect(priceFor(AI_MODEL)).toBe(PRICE);
    expect(priceFor("claude-opus-5")).toBe(FALLBACK_PRICE);
    expect(costUsd({ input_tokens: 1000, output_tokens: 1000 }, priceFor("claude-opus-5"))).toBeGreaterThan(costUsd({ input_tokens: 1000, output_tokens: 1000 }));
  });
});
