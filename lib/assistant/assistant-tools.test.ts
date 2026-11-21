import { describe, expect, it, vi } from "vitest";
import { Proposal, Snapshot, type AssistantContext, type StreamEvent } from "@/lib/assistant/protocol";

vi.mock("server-only", () => ({}));
const { assistantTools } = await import("@/lib/assistant/tools");
const { daysMask, recordsCard, setsWords } = await import("@/lib/assistant/change-tools");

// The assistant's tools against a made-up student's whole device: every read
// tool reaches its area, and every change comes back as one card in plain
// words, with the ops the device will run, or as a reason there is none.

// Friday 20 November 2026, 6:40 PM on the student's clock.
const ctx: AssistantContext = { today: "2026-11-20", time: "18:40", timezone: "America/Phoenix", view: "Today", focus: null };

const base: Snapshot = Snapshot.parse({
  profile: { name: "Sam", school: null, weight_unit: "lb", set_up_on: "2026-11-01" },
  courses: [{ id: "c-chm", name: "Chemistry", code: "CHM" }],
  assignments: [
    { id: "a-essay", title: "Essay draft: Reconstruction", course: null, kind: "project", due_date: "2026-11-22", due_time: null, estimate_min: 120, status: "todo", notes: null },
    { id: "a-lab", title: "Lab report: Titration", course: "Chemistry", kind: "homework", due_date: "2026-11-19", due_time: null, estimate_min: 40, status: "done", notes: null, completed_on: "2026-11-19" },
  ],
  habits: [{ id: "h-read", name: "Read 20 minutes", days: "Every day", mask: 127, due_today: true, done_today: false, streak: 3, strength: 0.4, started_on: "2026-11-01", done_on: ["2026-11-17", "2026-11-18", "2026-11-19"] }],
  goals: [
    { id: "g-laptop", title: "Laptop", progress: "$120 of $800", deadline: null, pace: null, measure: "money", start: 0, target: 800, current: 120, steps: [], history: [{ on: "2026-11-10", value: 120 }] },
    { id: "g-apps", title: "Apply to colleges", progress: "0 of 1 steps done", deadline: null, pace: null, measure: "steps", start: 0, target: 1, current: 0, steps: [{ id: "s-essay", title: "Write the essay", done_on: null }] },
  ],
  decks: [
    {
      id: "d-spa",
      title: "Spanish verbs",
      cards: 2,
      due: 1,
      known: 0.5,
      assignment_id: null,
      card_list: [
        { id: "k-ser", front: "ser", back: "to be (lasting)", state: "review", due_on: "2026-11-21", reps: 3, lapses: 0 },
        { id: "k-ir", front: "ir", back: "to go", state: "new", due_on: "2026-11-20", reps: 0, lapses: 0 },
      ],
      quizzes: [{ on: "2026-11-18", correct: 7, total: 10 }],
    },
  ],
  reviews: [{ on: "2026-11-19", deck_id: "d-spa", again: 1, hard: 0, good: 4, easy: 1 }],
  focus: [],
  sleep: [
    { night: "2026-11-18", bed_at: "23:00", wake_at: "07:00", minutes: 480, quality: 4 },
    { night: "2026-11-17", bed_at: "23:30", wake_at: "06:30", minutes: 420, quality: null },
  ],
  workouts: [
    {
      id: "w-push",
      name: "Push day",
      on: "2026-11-18",
      start: "17:00",
      minutes: 45,
      going: false,
      notes: null,
      routine: null,
      sets: [{ exercise: "Bench press", set: 1, reps: 8, weight: 135, done: true }],
    },
  ],
  routines: [{ id: "r-push", name: "Push day", exercises: [{ exercise: "Bench press", sets: 3, reps: 8, weight: 135 }] }],
  bests: [{ exercise: "Bench press", best_weight: 135, best_reps: 8, estimated_max: 171, last_done_on: "2026-11-18" }],
});

type Tool = { name: string; run: (input: unknown) => Promise<string>; parse: (input: unknown) => unknown };
type Card = Extract<Proposal, { kind: "records" }>;

function device(snapshot: Snapshot = base) {
  const events: StreamEvent[] = [];
  const tools = assistantTools(snapshot, ctx, (e) => events.push(e)) as unknown as Tool[];
  return {
    async run(name: string, input: unknown = {}): Promise<string> {
      const tool = tools.find((t) => t.name === name);
      if (!tool) throw new Error(`no tool ${name}`);
      return tool.run(tool.parse(input));
    },
    /** The cards sent, each checked against the protocol the panel trusts. */
    cards(): Card[] {
      return events.flatMap((e) => {
        if (e.type !== "proposal") return [];
        const p = Proposal.parse(e.proposal);
        return p.kind === "records" ? [p] : [];
      });
    },
    names: tools.map((t) => t.name),
  };
}
const read = async (d: ReturnType<typeof device>, name: string, input: unknown = {}) => JSON.parse(await d.run(name, input));

describe("what the assistant can read", () => {
  it("has a tool for every area of the app", () => {
    expect(device().names).toEqual(
      expect.arrayContaining(["get_overview", "get_homework", "get_habits", "get_goals", "get_decks", "get_cards", "get_study_history", "get_sleep", "get_workouts", "get_campus_xp", "search_my_stuff"]),
    );
  });

  it("starts from an overview: the name, last night, what is going on today", async () => {
    const night = { ...base, sleep: [{ night: "2026-11-19", bed_at: "22:45", wake_at: "06:50", minutes: 485, quality: 5 }, ...(base.sleep ?? [])] };
    const o = await read(device(night), "get_overview");
    expect(o.student).toMatchObject({ name: "Sam", weight_unit: "lb" });
    expect(o.today.last_night).toEqual({ asleep: "8h 5m", bed: "22:45", woke: "06:50", quality: "Great" });
    expect(o.today.habits_due).toEqual([{ name: "Read 20 minutes", done: false, streak: 3 }]);
    expect(o.how_much).toMatchObject({ homework_finished: 1, nights_logged: 3, workouts: 1, flashcards: 2, quizzes_taken: 1 });
  });

  it("reads habits back as far as asked, counting the due days", async () => {
    const h = await read(device(), "get_habits", { days: 7 });
    expect(h.period).toEqual({ from: "2026-11-14", to: "2026-11-20" });
    expect(h.habits[0]).toMatchObject({ done_in_period: 3, due_days_in_period: 7, done_on: ["2026-11-17", "2026-11-18", "2026-11-19"], strength: "40%" });
  });

  it("reads sleep night by night, with the average", async () => {
    const s = await read(device(), "get_sleep");
    expect(s).toMatchObject({ nights_logged: 2, average: "7h 30m", shortest: { night: "2026-11-17", asleep: "7h" } });
    expect(s.nights[1]).toEqual({ night: "2026-11-18", bed: "23:00", woke: "07:00", asleep: "8h", quality: "Good" });
  });

  it("reads every card of a deck, a page at a time, and finds things by their words", async () => {
    const d = device();
    expect((await read(d, "get_cards", { deck_id: "d-spa", offset: 1, limit: 1 })).cards).toEqual([base.decks[0].card_list![1]]);
    const found = await read(d, "search_my_stuff", { text: "to go" });
    expect(found.matches).toEqual([{ kind: "card in Spanish verbs", id: "k-ir", title: "ir", match: "to go" }]);
  });

  it("reads finished homework from any date back", async () => {
    const h = await read(device(), "get_homework", { include_done: true, done_since: "2026-01-01" });
    expect(h.finished.map((a: { id: string }) => a.id)).toEqual(["a-lab"]);
    expect(h.finished[0].finished_on).toBe("2026-11-19");
  });

  it("still answers an app open from before, which sends only part of this", () => {
    const old = { courses: [{ name: "Chemistry", code: "CHM" }], assignments: [], habits: [{ name: "Read", days: "Every day", due_today: true, done_today: false, streak: 0 }], goals: [], decks: [] };
    expect(() => Snapshot.parse(old)).not.toThrow();
  });
});

describe("what the assistant can change, always as a card to confirm", () => {
  it("logs last night's sleep in plain words, and turns down times that make no sense", async () => {
    const d = device();
    const said = await d.run("propose_sleep", { log: [{ night: "2026-11-19", bed_at: "22:45", wake_at: "06:50", quality: 4 }] });
    expect(said).toContain("Nothing changes unless they press Confirm");
    expect(d.cards()).toEqual([
      {
        kind: "records",
        title: "Log last night: 10:45 PM to 6:50 AM, 8h 5m, Good?",
        done: "Logged last night",
        lines: ["Log last night: 10:45 PM to 6:50 AM, 8h 5m, Good"],
        ops: [{ op: "log-sleep", night: "2026-11-19", bed_at: "22:45", wake_at: "06:50", quality: 4 }],
      },
    ]);
    expect(await d.run("propose_sleep", { log: [{ night: "2026-11-19", bed_at: "07:00", wake_at: "07:10" }] })).toContain("less than half an hour");
    await d.run("propose_sleep", { log: [{ night: "2026-11-18", bed_at: "23:00", wake_at: "07:30" }] });
    expect(d.cards().at(-1)?.title).toBe("Change the night of Wed, Nov 18: 11:00 PM to 7:30 AM, 8h 30m?");
  });

  it("ticks habits for today or the two weeks before, and leaves out a tick already there", async () => {
    const d = device();
    const said = await d.run("propose_habits", {
      tick: [
        { habit_id: "h-read", date: "2026-11-20", done: true },
        { habit_id: "h-read", date: "2026-11-19", done: true },
      ],
    });
    expect(said).toContain("already ticked for yesterday");
    expect(d.cards()[0]).toMatchObject({ title: "Tick off “Read 20 minutes” for today?", ops: [{ op: "tick-habit", habit_id: "h-read", date: "2026-11-20", done: true }] });
    expect(await d.run("propose_habits", { tick: [{ habit_id: "h-read", date: "2026-11-01", done: true }] })).toContain("up to 13 days back");
    expect(await d.run("propose_habits", { tick: [{ habit_id: "nope", date: "2026-11-20", done: true }] })).toContain("No habit has that id");
    await d.run("propose_habits", { add: [{ name: "Stretch", days: ["mon", "wed", "fri"] }] });
    expect(d.cards().at(-1)).toMatchObject({ title: "Add the habit “Stretch”, on Mon, Wed, Fri?", ops: [{ op: "add-habit", name: "Stretch", days: 42 }] });
  });

  it("adds money to a savings goal as it is when confirmed, and keeps lifts in kilograms", async () => {
    const d = device();
    await d.run("propose_goals", { change: [{ goal_id: "g-laptop", add_amount: 20 }] });
    expect(d.cards()[0]).toMatchObject({ title: "“Laptop”: add $20, making $140 of $800?", ops: [{ op: "change-goal", id: "g-laptop", add: 20 }] });
    await d.run("propose_goals", { add: [{ title: "Bench 185", measure: "lift", target: 185, exercise: "Bench press" }] });
    expect(d.cards()[1]).toMatchObject({
      title: "Add the goal “Bench 185”: Bench press to 185 lb?",
      ops: [{ op: "add-goal", goal: { measure: "lift", exercise: "Bench press", start_value: 61.23, target_value: 83.91, current_value: null }, steps: [] }],
    });
    await d.run("propose_goals", { steps: [{ goal_id: "g-apps", tick: ["s-essay"] }] });
    expect(d.cards()[2]).toMatchObject({ title: "“Apply to colleges”: tick off “Write the essay”?", ops: [{ op: "tick-step", id: "s-essay", done: true }] });
    expect(await d.run("propose_goals", { change: [{ goal_id: "g-apps", set_current: 3 }] })).toContain("not a number or money goal");
  });

  it("logs a workout with its sets in kilograms, written out the way people say it", async () => {
    const d = device();
    const bench = { exercise: "Bench press", reps: 8, weight: 135 };
    await d.run("propose_workouts", { log: [{ name: "Push day", date: "2026-11-19", start: "17:00", minutes: 50, sets: [bench, bench, { ...bench, reps: 6 }] }] });
    const card = d.cards()[0];
    expect(card.title).toBe("Log “Push day” yesterday at 5:00 PM, 50 min: Bench press 3 sets (8, 8, 6 reps) at 135 lb?");
    expect(card.ops[0]).toMatchObject({ op: "log-workout", day: "2026-11-19", start: "17:00", minutes: 50, sets: [{ exercise: "Bench press", reps: 8, weight_kg: 61.23 }, {}, { reps: 6 }] });
    expect(await d.run("propose_workouts", { log: [{ date: "2026-11-21", start: "08:00", minutes: 30 }] })).toContain("in the future");
    const going = device({ ...base, workouts: [{ ...base.workouts![0], going: true, minutes: null }] });
    expect(await going.run("propose_workouts", { log: [{ minutes: null, routine_id: "r-push" }] })).toContain("already going");
  });

  it("starts a focus timer for some homework, and can only stop one that is running", async () => {
    const d = device();
    expect(await d.run("propose_focus_timer", { action: "stop" })).toContain("No timer is running");
    await d.run("propose_focus_timer", { action: "start", assignment_id: "a-essay" });
    expect(d.cards()[0]).toMatchObject({
      title: "Start a 25-minute focus timer for “Essay draft: Reconstruction”?",
      ops: [{ op: "start-focus", minutes: 25, label: "Essay draft: Reconstruction", assignment_id: "a-essay", deck_id: null }],
    });
  });

  it("finds cards by id, and a removed card names its deck", async () => {
    const d = device();
    await d.run("propose_study", { remove_cards: ["k-ser"] });
    expect(d.cards()[0]).toMatchObject({ title: "Remove 1 card from “Spanish verbs”: “ser”?", ops: [{ op: "remove-card", id: "k-ser" }] });
    expect(await d.run("propose_study", { add_cards: [{ deck_id: "nope", cards: [{ front: "a", back: "b", distractors: [] }] }] })).toContain("No deck has that id");
  });

  it("takes finished homework back, adds courses with a code, and changes settings", async () => {
    const d = device();
    await d.run("propose_reopen_or_remove", { reopen: ["a-lab"] });
    await d.run("propose_courses", { add: [{ name: "Biology" }] });
    await d.run("propose_settings", { weight_unit: "kg" });
    expect(d.cards().map((c) => c.title)).toEqual(["Mark “Lab report: Titration” not done?", "Add the course “Biology” (BIO)?", "Show weights in kilograms?"]);
    expect(await d.run("propose_courses", { add: [{ name: "Chemistry" }] })).toContain("already have");
    expect(await d.run("propose_settings", { weight_unit: "lb" })).toContain("set already");
  });

  it("puts several changes on one card, listed", () => {
    const lines = [
      { ask: "Tick off “Read” for today", done: "Ticked off “Read”" },
      { ask: "Log last night", done: "Logged last night" },
    ];
    const card = recordsCard(lines, [{ op: "stop-focus" }]);
    expect(card).toMatchObject({ title: "Make these 2 changes?", done: "Made 2 changes", lines: ["Tick off “Read” for today", "Log last night"] });
    expect(daysMask(["sun", "sat"])).toBe(65);
    expect(setsWords([{ exercise: "Pull-up", reps: 10, weight: null }], "kg")).toBe("Pull-up 1 set (10 reps)");
  });
});
