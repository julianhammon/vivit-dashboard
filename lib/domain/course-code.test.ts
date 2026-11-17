import { describe, expect, it } from "vitest";
import { courseCode, uniqueCode } from "./course-code";

describe("courseCode", () => {
  it("knows common subjects", () => {
    expect(courseCode("Chemistry")).toBe("CHM");
    expect(courseCode("Algebra II")).toBe("ALG");
    expect(courseCode("English 11")).toBe("ENG");
    expect(courseCode("US History")).toBe("HIS");
    expect(courseCode("AP Biology")).toBe("BIO");
    expect(courseCode("Spanish III")).toBe("SPA");
    expect(courseCode("Computer Science")).toBe("CS");
  });

  it("falls back to the first meaningful word", () => {
    expect(courseCode("Honors Robotics")).toBe("ROB");
    expect(courseCode("Ceramics")).toBe("CER");
  });
});

describe("uniqueCode", () => {
  it("adds a digit when the code is taken", () => {
    expect(uniqueCode("BIO", [])).toBe("BIO");
    expect(uniqueCode("BIO", ["BIO"])).toBe("BIO2");
    expect(uniqueCode("BIO", ["bio", "BIO2"])).toBe("BIO3");
  });
});
