import { describe, expect, it } from "vitest";
import { AT_RISK_DAYS, riskReason, testsAtRisk, type TestStudy } from "@/lib/domain/study";

const test = (over: Partial<TestStudy>): TestStudy => ({ id: "t", days: 3, cards: 0, mastery: null, studied: false, ...over });

describe("tests at risk", () => {
  it("flags a test with flashcards that are mostly not known yet, saying how much is", () => {
    expect(riskReason(test({ cards: 10, mastery: 0.42 }))).toBe("42% known");
    expect(riskReason(test({ cards: 10, mastery: 0 }))).toBe("0% known");
  });

  it("leaves a test alone once most of its cards are known", () => {
    expect(riskReason(test({ cards: 10, mastery: 0.75 }))).toBeNull();
  });

  it("flags a test with no flashcards only when nothing was studied for it", () => {
    expect(riskReason(test({ cards: 0, studied: false }))).toBe("not studied yet");
    expect(riskReason(test({ cards: 0, studied: true }))).toBeNull();
  });

  it("looks only a week ahead, and not at the past", () => {
    expect(riskReason(test({ days: AT_RISK_DAYS }))).toBe("not studied yet");
    expect(riskReason(test({ days: AT_RISK_DAYS + 1 }))).toBeNull();
    expect(riskReason(test({ days: -1 }))).toBeNull();
  });

  it("lists them soonest first", () => {
    const list = testsAtRisk([test({ id: "friday", days: 3 }), test({ id: "fine", days: 1, cards: 5, mastery: 0.9 }), test({ id: "tomorrow", days: 1 })]);
    expect(list).toEqual([
      { id: "tomorrow", reason: "not studied yet" },
      { id: "friday", reason: "not studied yet" },
    ]);
  });
});
