import { describe, expect, it } from "vitest";
import { stepsNote } from "@/lib/assistant/proposals";

describe("steps saved to an assignment's notes", () => {
  const steps = [
    { text: "Outline the argument", minutes: 20 },
    { text: "Write the body", minutes: null },
  ];

  it("lists them numbered, with minutes where given", () => {
    expect(stepsNote(null, steps)).toBe("Steps:\n1. Outline the argument (20 min)\n2. Write the body");
  });

  it("goes under notes already there", () => {
    expect(stepsNote("Use the rubric. ", steps)).toBe("Use the rubric.\n\nSteps:\n1. Outline the argument (20 min)\n2. Write the body");
  });
});
