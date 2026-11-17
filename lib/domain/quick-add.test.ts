import { describe, expect, it } from "vitest";
import type { Course } from "@/lib/data/types";
import { parseQuickAdd } from "./quick-add";

// Tuesday 10 November 2026, 6:42 PM local.
const NOW = new Date(2026, 10, 10, 18, 42);

function course(id: string, name: string, code: string): Course {
  return {
    id,
    name,
    code,
    position: 0,
    source: "local",
    external_id: null,
    read_only: false,
    created_at: "",
    updated_at: "",
    deleted_at: null,
  };
}

const COURSES = [
  course("chm", "Chemistry", "CHM"),
  course("alg", "Algebra II", "ALG"),
  course("bio", "Biology", "BIO"),
  course("eng", "English 11", "ENG"),
];

describe("parseQuickAdd", () => {
  it("reads a course, a weekday and a time", () => {
    expect(parseQuickAdd("chem lab due friday 5pm", COURSES, NOW)).toEqual({
      title: "Chem lab",
      due_date: "2026-11-13",
      due_time: "17:00:00",
      course_id: "chm",
      kind: "homework",
      estimate_min: null,
    });
  });

  it("leaves numbers in the title alone", () => {
    const parsed = parseQuickAdd("ALG problem set 4.3 due friday", COURSES, NOW);
    expect(parsed.title).toBe("ALG problem set 4.3");
    expect(parsed.due_date).toBe("2026-11-13");
    expect(parsed.due_time).toBeNull();
    expect(parsed.course_id).toBe("alg");
  });

  it("treats tonight as today with no fixed time", () => {
    const parsed = parseQuickAdd("read the crucible act 2 tonight", COURSES, NOW);
    expect(parsed).toMatchObject({ title: "Read the crucible act 2", due_date: "2026-11-10", due_time: null, kind: "reading" });
  });

  it("recognises tests and quizzes", () => {
    expect(parseQuickAdd("bio test next thursday", COURSES, NOW)).toMatchObject({
      title: "Bio test",
      kind: "test",
      course_id: "bio",
      due_date: "2026-11-19",
    });
    expect(parseQuickAdd("vocab quiz tomorrow 8am", COURSES, NOW)).toMatchObject({
      kind: "quiz",
      due_date: "2026-11-11",
      due_time: "08:00:00",
    });
  });

  it("reads an estimate in minutes or hours", () => {
    expect(parseQuickAdd("essay draft by Dec 3 ~2h", COURSES, NOW)).toMatchObject({
      title: "Essay draft",
      kind: "project",
      due_date: "2026-12-03",
      estimate_min: 120,
    });
    expect(parseQuickAdd("worksheet 45 min", COURSES, NOW).estimate_min).toBe(45);
  });

  it("keeps plain text as the title", () => {
    expect(parseQuickAdd("spanish worksheet", COURSES, NOW)).toEqual({
      title: "Spanish worksheet",
      due_date: null,
      due_time: null,
      course_id: null,
      kind: "homework",
      estimate_min: null,
    });
  });

  it("never returns an empty title", () => {
    expect(parseQuickAdd("tomorrow", COURSES, NOW).title).toBe("Tomorrow");
  });
});
