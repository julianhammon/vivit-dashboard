import { describe, expect, it } from "vitest";
import { bestFor, bestMap, byStart, e1rm, formatLift, formatVolume, groupSets, lastTime, liftIn, liftToKg, recordBook, suggestExercises, summarize, workoutRecords, type ExerciseBest } from "@/lib/domain/workouts";

let n = 0;
const set = (over: Partial<{ id: string; workout_id: string; exercise: string; exercise_position: number; set_number: number; reps: number | null; weight_kg: number | null; done: boolean }> = {}) => ({
  id: `s${(n += 1)}`,
  workout_id: "w1",
  exercise: "Bench press",
  exercise_position: 0,
  set_number: 1,
  reps: 5,
  weight_kg: 100,
  done: true,
  ...over,
});

describe("estimated one-rep max", () => {
  it("uses Epley for 2 to 12 reps, the weight itself for 1, and nothing past 12", () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 5)).toBeCloseTo(116.67, 1);
    expect(e1rm(100, 15)).toBeNull();
    expect(e1rm(null, 5)).toBeNull();
  });
});

describe("units", () => {
  it("rounds pounds to the half and kilograms to the quarter", () => {
    expect(liftIn(61.235, "lb")).toBe(135);
    expect(liftIn(62.6, "kg")).toBe(62.5);
    expect(formatLift(liftToKg(135, "lb"), "lb")).toBe("135 lb");
    expect(formatVolume(1000, "kg")).toBe("1,000 kg");
  });
});

describe("personal records", () => {
  const best: ExerciseBest = { exercise: "Bench Press", best_weight_kg: 100, best_e1rm_kg: 116.67, best_reps: 8, sets: 20, last_done: "2026-11-10" };

  it("finds the best for an exercise whatever its case", () => {
    expect(bestFor([best], "bench press")?.sets).toBe(20);
  });

  it("marks one top set per exercise: heavier first, then a better estimated max", () => {
    const before = bestMap([best]);
    const light = set({ weight_kg: 95 });
    const heavy = set({ weight_kg: 102.5, reps: 1 });
    expect([...workoutRecords([light, heavy], before)]).toEqual([[heavy.id, "weight"]]);
    const more = set({ weight_kg: 100, reps: 6 });
    expect([...workoutRecords([set({ weight_kg: 100, reps: 5 }), more], before)]).toEqual([[more.id, "e1rm"]]);
    expect(workoutRecords([set({ weight_kg: 95, reps: 5 }), set({ done: false, weight_kg: 200 })], before).size).toBe(0);
  });

  it("counts reps for sets without weight, and nothing the first time", () => {
    const pullups: ExerciseBest = { exercise: "Pull-up", best_weight_kg: null, best_e1rm_kg: null, best_reps: 10, sets: 6, last_done: "2026-11-01" };
    const twelve = set({ exercise: "Pull-up", weight_kg: null, reps: 12 });
    expect([...workoutRecords([twelve], bestMap([pullups]))]).toEqual([[twelve.id, "reps"]]);
    expect(workoutRecords([set({ exercise: "Squat", weight_kg: 140 })], bestMap([best])).size).toBe(0);
  });

  it("goes through workouts in order, each against the ones before it", () => {
    const workouts = [
      { id: "b", started_at: "2026-11-05T17:00:00Z" },
      { id: "a", started_at: "2026-11-01T17:00:00Z" },
      { id: "c", started_at: "2026-11-09T17:00:00Z" },
    ];
    const first = set({ workout_id: "a", weight_kg: 80 });
    const second = set({ workout_id: "b", weight_kg: 85 });
    const third = set({ workout_id: "c", weight_kg: 85 });
    const book = recordBook([], workouts, [third, second, first], (iso) => iso.slice(0, 10));
    expect(book.records.has(first.id)).toBe(false);
    expect(book.records.get(second.id)).toBe("weight");
    expect(book.records.has(third.id)).toBe(false);
    expect(book.counts.get("b")).toBe(1);
    expect(book.before.get("c")?.get("bench press")?.best_weight_kg).toBe(85);
    expect(book.bests).toMatchObject([{ exercise: "Bench press", best_weight_kg: 85, sets: 3, last_done: "2026-11-09" }]);
  });

  it("finds what was done last time, before this workout", () => {
    const workouts = [
      { id: "c", started_at: "2026-11-09T17:00:00Z" },
      { id: "b", started_at: "2026-11-05T17:00:00Z" },
      { id: "a", started_at: "2026-11-01T17:00:00Z" },
    ];
    const sets = new Map([
      ["b", [set({ workout_id: "b", set_number: 2, weight_kg: 85 }), set({ workout_id: "b", set_number: 1, weight_kg: 80 })]],
      ["c", [set({ workout_id: "c", weight_kg: 90 })]],
    ]);
    expect(lastTime("bench press", workouts, sets, workouts[0]).map((s) => s.weight_kg)).toEqual([80, 85]);
    expect(lastTime("bench press", workouts, sets, null).map((s) => s.weight_kg)).toEqual([90]);
    expect(lastTime("squat", workouts, sets, null)).toEqual([]);
  });
});

describe("a workout's shape", () => {
  it("groups sets by exercise in order", () => {
    const groups = groupSets([set({ exercise_position: 1, exercise: "Squat" }), set({ set_number: 2 }), set()]);
    expect(groups.map((g) => [g.exercise, g.sets.map((s) => s.set_number)])).toEqual([
      ["Bench press", [1, 2]],
      ["Squat", [1]],
    ]);
  });

  it("sums exercises, sets, volume and minutes, leaving out sets not done", () => {
    const s = summarize({ started_at: "2026-11-12T17:00:00Z", ended_at: "2026-11-12T17:52:00Z" }, [set(), set({ set_number: 2 }), set({ done: false }), set({ exercise: "Squat", weight_kg: 140, reps: 3 })]);
    expect(s).toEqual({ exercises: 2, sets: 3, volumeKg: 1420, minutes: 52 });
  });
});

describe("exercise suggestions", () => {
  it("puts ones done before first, in their own spelling", () => {
    expect(suggestExercises("", ["Cable fly"], 2)).toEqual(["Cable fly", "Bench press"]);
    expect(suggestExercises("bench", ["bench press"])).toEqual(["bench press", "Incline bench press", "Dumbbell bench press"]);
  });

  it("matches the start of a name before the middle, and never repeats", () => {
    expect(suggestExercises("dumb", [])).toEqual(["Dumbbell row", "Dumbbell bench press", "Dumbbell shoulder press"]);
    expect(suggestExercises("press", [])[0]).toBe("Bench press");
    const list = suggestExercises("press", ["Bench Press"], 20);
    expect(new Set(list.map((n) => n.toLowerCase())).size).toBe(list.length);
  });
});

describe("the order workouts happened in", () => {
  const set = (id: string, workout_id: string, weight_kg: number) => ({ id, workout_id, exercise: "Bench press", reps: 5, weight_kg, done: true });

  it("puts two started in the same second in the order they were made", () => {
    const first = { id: "w-z", started_at: "2026-11-18T17:00:00.000Z", created_at: "2026-11-18T17:00:00.100Z" };
    const second = { id: "w-a", started_at: "2026-11-18T17:00:00.000Z", created_at: "2026-11-18T17:00:00.900Z" };
    expect([second, first].sort(byStart).map((w) => w.id)).toEqual(["w-z", "w-a"]);
    // The second beats the first even though its id sorts before it.
    const book = recordBook([], [second, first], [set("s1", "w-z", 60), set("s2", "w-a", 65)], (iso) => iso.slice(0, 10));
    expect(book.records.get("s2")).toBe("weight");
    expect(book.records.has("s1")).toBe(false);
  });
});
