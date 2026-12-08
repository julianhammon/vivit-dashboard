import { expect, test, type Locator, type Page } from "@playwright/test";

// The assistant, end to end in a browser, with the AI's answers stood in for
// at the network: no code to type (and the code screen coming back if the
// built-in code is switched off), what a question carries
// (everything on the device: homework, habits and their days, goals, every
// card, sleep, workouts, the name), proposals that change nothing until
// Confirm, one card changing things all over the app and Undo taking it all
// back, a card that no longer fits changing nothing, Not now, refusals, the
// conversation surviving a reload, and asking from the command palette. No
// real AI calls, no cost.

// The AI's answers are stood in for at the network. Once the app's service worker
// controls a page, Playwright cannot always see its requests, so these tests run
// without one; the install and offline check (scripts/check-pwa.mjs) covers it.
test.use({ serviceWorkers: "block" });

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message.split(/\r?\n/)[0]));
});
test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page) ?? [], "errors thrown in the page").toEqual([]);
});

const CODE = "TEST-CODE1";
/** The code built into the app, which every device starts with. */
const OPEN_CODE = "VIVIT-OPEN";
const pad = (n: number) => String(n).padStart(2, "0");
function day(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const record = () => {
  const stamp = new Date().toISOString();
  return { source: "local", external_id: null, read_only: false, created_at: stamp, updated_at: stamp, deleted_at: null };
};

/** A device set up as "Tester", with one course and one essay due in two days. */
async function setUp(page: Page) {
  await page.goto("/setup");
  await page.getByRole("textbox", { name: "Name" }).fill("Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  if (await page.getByRole("heading", { name: "Put it on your phone" }).isVisible()) await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.evaluate(
    async ({ course, essay }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open("vivit");
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      const tx = db.transaction(["courses", "assignments"], "readwrite");
      tx.objectStore("courses").put(course);
      tx.objectStore("assignments").put(essay);
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    {
      course: { id: "c-his", name: "US History", code: "HIS", position: 0, ...record() },
      essay: {
        id: "a-essay",
        course_id: "c-his",
        title: "Essay draft: Reconstruction",
        kind: "project",
        notes: null,
        url: null,
        due_date: day(2),
        due_time: null,
        estimate_min: 120,
        status: "todo",
        completed_at: null,
        ...record(),
      },
    },
  );
  await page.reload();
}

/** The assistant panel: docked on a laptop, a drawer from the tab bar on a phone. */
async function openAssistant(page: Page): Promise<Locator> {
  const docked = page.getByRole("complementary", { name: "Assistant" });
  if (await docked.isVisible()) return docked;
  await page.getByRole("button", { name: "Assistant", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Assistant" });
  await expect(drawer).toBeVisible();
  return drawer;
}

/** Types an access code when the panel asks for one. Every device has one built in, so usually it does not. */
async function turnOn(panel: Locator, code = CODE) {
  const box = panel.getByRole("textbox", { name: "Access code" });
  if (!(await box.isVisible())) return;
  await box.fill(code);
  await panel.getByRole("button", { name: "Turn on" }).click();
}

type Row = Record<string, unknown>;
type Body = {
  code: string;
  device: string;
  messages: { role: string; content: string }[];
  context: { today: string; focus: string | null };
  snapshot: {
    profile?: Row;
    assignments: { id: string; title: string }[];
    habits: Row[];
    goals: Row[];
    decks: (Row & { card_list?: Row[] })[];
    sleep?: Row[];
    workouts?: Row[];
    xp?: { level: number; total_xp: number; challenges: { title: string; progress: string; done: boolean }[] };
  };
};

/** Puts records straight into the app's database, the way history builds up over days. */
async function seed(page: Page, stores: Record<string, object[]>) {
  await page.evaluate(async (stores) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("vivit");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction(Object.keys(stores), "readwrite");
    for (const [store, rows] of Object.entries(stores)) for (const row of rows) tx.objectStore(store).put(row);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, stores);
}

/** Every row of one store, straight from the browser's database. */
async function all(page: Page, store: string): Promise<Row[]> {
  return page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("vivit");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const rows = await new Promise<Record<string, unknown>[]>((resolve) => {
      const get = db.transaction(name).objectStore(name).getAll();
      get.onsuccess = () => resolve(get.result as Record<string, unknown>[]);
    });
    db.close();
    return rows;
  }, store);
}

const habit = { id: "h-read", name: "Read 20 minutes", days: 127, position: 0 };
const laptop = { id: "g-laptop", title: "Laptop", measure: "money", exercise: null, unit: null, start_value: 0, target_value: 800, current_value: 120, deadline: null, note: null, achieved_at: null };
type Answer = { status: number; json: unknown } | { events: object[] };

/** Stands in for the AI: each request gets the next answer. Returns the requests made. */
async function fakeAssistant(page: Page, answer: (body: Body, n: number) => Answer): Promise<Body[]> {
  const seen: Body[] = [];
  await page.route("**/api/assistant", async (route) => {
    const body = route.request().postDataJSON() as Body;
    seen.push(body);
    const a = answer(body, seen.length);
    if ("events" in a) {
      await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: a.events.map((e) => JSON.stringify(e)).join("\n") + "\n" });
    } else {
      await route.fulfill({ status: a.status, contentType: "application/json", body: JSON.stringify(a.json) });
    }
  });
  return seen;
}

const say = (text: string) => ({ events: [{ type: "status", text: "Looking at your homework" }, { type: "text", text }, { type: "done" }] });

async function ask(panel: Locator, text: string) {
  const box = panel.getByRole("textbox", { name: "Message the assistant" });
  await box.fill(text);
  await box.press("Enter");
}

/** Reads one assignment straight from the browser's database. */
async function assignment(page: Page, id: string) {
  return page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("vivit");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const row = await new Promise<Record<string, unknown> | undefined>((resolve) => {
      const get = db.transaction("assignments").objectStore("assignments").get(key);
      get.onsuccess = () => resolve(get.result as Record<string, unknown> | undefined);
    });
    db.close();
    return row;
  }, id);
}

async function assignmentsTitled(page: Page, title: string) {
  return page.evaluate(async (wanted) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("vivit");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const rows = await new Promise<Record<string, unknown>[]>((resolve) => {
      const all = db.transaction("assignments").objectStore("assignments").getAll();
      all.onsuccess = () => resolve(all.result as Record<string, unknown>[]);
    });
    db.close();
    return rows.filter((r) => r.title === wanted).map((r) => ({ deleted: Boolean(r.deleted_at), kind: r.kind, due_date: r.due_date }));
  }, title);
}

test("the assistant works straight away, with no code to type", async ({ page }) => {
  await setUp(page);
  const seen = await fakeAssistant(page, () => say("You have **one** thing due: the Reconstruction essay draft."));
  const panel = await openAssistant(page);
  // Every device has a code built in: no code screen, and the box is ready.
  await expect(panel.getByRole("heading", { name: "Turn on the AI assistant" })).toHaveCount(0);
  await expect(panel.getByRole("textbox", { name: "Message the assistant" })).toBeEnabled();

  await panel.getByRole("button", { name: "What is due this week?" }).click();
  await expect(panel.locator("[data-reply]").last()).toContainText("one thing due");
  expect(seen).toHaveLength(1);
  const sent = seen[0];
  expect(sent.code).toBe(OPEN_CODE);
  expect(sent.device).toMatch(/^[0-9a-f-]{36}$/);
  expect(sent.messages.at(-1)?.content).toMatch(/^\[\w+day \d{4}-\d{2}-\d{2}, \d{2}:\d{2} .*\]\nWhat is due this week\?$/);
  // Everything on the device goes with the question, the name they gave included.
  expect(sent.snapshot.assignments.map((a) => a.title)).toContain("Essay draft: Reconstruction");
  expect(sent.snapshot.profile).toMatchObject({ name: "Tester", weight_unit: "lb" });
  // So does Campus XP: nothing finished yet, and this week's three challenges.
  expect(sent.snapshot.xp).toMatchObject({ level: 1, total_xp: 0 });
  expect(sent.snapshot.xp?.challenges).toHaveLength(3);
});

test("with the built-in code switched off, the panel asks for one, keeps the question, and asks again after a wrong one", async ({ page }) => {
  await setUp(page);
  const seen = await fakeAssistant(page, (body) => {
    if (body.code === CODE) return say("You have **one** thing due: the Reconstruction essay draft.");
    const error = body.code === OPEN_CODE ? "The assistant needs an access code. Enter the one you were given." : "That access code is not right.";
    return { status: 401, json: { error, reason: "code" } };
  });
  const panel = await openAssistant(page);
  await panel.getByRole("button", { name: "What is due this week?" }).click();
  // Turned away: the code screen comes up with the reason, and the question waits.
  await expect(panel.getByRole("heading", { name: "Turn on the AI assistant" })).toBeVisible();
  await expect(panel.getByRole("alert")).toHaveText("The assistant needs an access code. Enter the one you were given.");
  await expect(panel.getByText("Your question is sent as soon as the code is in.")).toBeVisible();

  await turnOn(panel, "WRONG-CODE");
  await expect(panel.getByRole("alert")).toHaveText("That access code is not right.");
  await turnOn(panel);
  await expect(panel.locator("[data-reply]").last()).toContainText("one thing due");
  expect(seen.map((r) => r.code)).toEqual([OPEN_CODE, "WRONG-CODE", CODE]);
});

test("a proposed change waits for Confirm, and Undo takes it back", async ({ page }) => {
  await setUp(page);
  await fakeAssistant(page, () => ({
    events: [
      { type: "text", text: "Here it is, for you to confirm." },
      {
        type: "proposal",
        id: "p-1",
        proposal: { kind: "add-assignments", items: [{ title: "Unit 3 test", course: "US History", kind: "test", due_date: day(3), due_time: "08:00", estimate_min: 60, notes: null }] },
      },
      { type: "done" },
    ],
  }));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "I have a history test in 3 days at 8am");

  const card = panel.locator('[data-proposal="waiting"]');
  await expect(card).toContainText("Add this?");
  await expect(card).toContainText("Unit 3 test");
  await expect(card).toContainText("US History · Test");
  // Nothing is saved before Confirm.
  expect(await assignmentsTitled(page, "Unit 3 test")).toEqual([]);

  await card.getByRole("button", { name: "Confirm" }).click();
  const done = panel.locator('[data-proposal="done"]');
  await expect(done).toContainText("Added “Unit 3 test”");
  expect(await assignmentsTitled(page, "Unit 3 test")).toEqual([{ deleted: false, kind: "test", due_date: day(3) }]);

  await done.getByRole("button", { name: "Undo" }).click();
  await expect(panel.locator('[data-proposal="undone"]')).toContainText("Undone");
  expect(await assignmentsTitled(page, "Unit 3 test")).toEqual([{ deleted: true, kind: "test", due_date: day(3) }]);
});

test("a question carries everything on the device: sleep, workouts, every day a habit was done, every card, goals", async ({ page }) => {
  await setUp(page);
  const stamp = new Date().toISOString();
  const started = new Date();
  started.setDate(started.getDate() - 1);
  started.setHours(17, 0, 0, 0);
  await seed(page, {
    habits: [{ ...habit, ...record() }],
    habit_checks: [
      { habit_id: "h-read", checked_on: day(-2), ...record() },
      { habit_id: "h-read", checked_on: day(-1), ...record() },
    ],
    goals: [{ ...laptop, ...record() }],
    goal_entries: [{ id: "e-1", goal_id: "g-laptop", value: 120, at: stamp, ...record() }],
    decks: [{ id: "d-spa", title: "Spanish verbs", course_id: null, assignment_id: null, position: 0, ...record() }],
    cards: [
      {
        id: "k-ser",
        deck_id: "d-spa",
        front: "ser",
        back: "to be",
        distractors: [],
        position: 0,
        due: stamp,
        stability: 0,
        difficulty: 0,
        elapsed_days: 0,
        scheduled_days: 0,
        learning_steps: 0,
        reps: 0,
        lapses: 0,
        state: 0,
        last_review: null,
        ...record(),
      },
    ],
    sleep_logs: [{ id: "n-1", night: day(-1), bed_at: "22:45", wake_at: "06:50", minutes: 485, quality: 4, ...record() }],
    workouts: [{ id: "w-1", name: "Push day", started_at: started.toISOString(), ended_at: new Date(started.getTime() + 45 * 60_000).toISOString(), notes: null, routine_id: null, ...record() }],
    workout_sets: [{ id: "set-1", workout_id: "w-1", exercise: "Bench press", exercise_position: 0, set_number: 1, reps: 8, weight_kg: 61.23, duration_s: null, distance_m: null, done: true, ...record() }],
  });
  const seen = await fakeAssistant(page, () => say("You slept 8h 5m last night."));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "How did I sleep, and how is my bench going?");
  await expect(panel.locator("[data-reply]").last()).toContainText("8h 5m");

  const s = seen[0].snapshot;
  expect(s.sleep).toEqual([{ night: day(-1), bed_at: "22:45", wake_at: "06:50", minutes: 485, quality: 4 }]);
  // Weights are kept in kilograms and sent in the student's unit.
  expect(s.workouts?.[0]).toMatchObject({ name: "Push day", minutes: 45, going: false, sets: [{ exercise: "Bench press", set: 1, reps: 8, weight: 135, done: true }] });
  expect(s.habits[0]).toMatchObject({ name: "Read 20 minutes", mask: 127, done_on: [day(-2), day(-1)] });
  expect(s.decks[0].card_list).toEqual([expect.objectContaining({ id: "k-ser", front: "ser", back: "to be", state: "new" })]);
  expect(s.goals[0]).toMatchObject({ title: "Laptop", measure: "money", current: 120, target: 800, history: [{ value: 120 }] });
});

test("one card can change things all over the app: Confirm makes every change, and Undo takes them all back", async ({ page }) => {
  await setUp(page);
  const earlier = new Date(Date.now() - 86_400_000).toISOString();
  await seed(page, {
    habits: [{ ...habit, ...record() }],
    goals: [{ ...laptop, ...record(), updated_at: earlier }],
  });
  await fakeAssistant(page, () => ({
    events: [
      { type: "text", text: "Here you go." },
      {
        type: "proposal",
        id: "p-r",
        proposal: {
          kind: "records",
          title: "Make these 4 changes?",
          done: "Made 4 changes",
          lines: [
            "Log last night: 10:45 PM to 6:50 AM, 8h 5m, Good",
            "Tick off “Read 20 minutes” for today",
            "“Laptop”: add $20, making $140 of $800",
            "Start a 25-minute focus timer for “Essay draft: Reconstruction”",
          ],
          ops: [
            { op: "log-sleep", night: day(-1), bed_at: "22:45", wake_at: "06:50", quality: 4 },
            { op: "tick-habit", habit_id: "h-read", date: day(0), done: true },
            { op: "change-goal", id: "g-laptop", add: 20 },
            { op: "start-focus", minutes: 25, label: "Essay draft: Reconstruction", assignment_id: "a-essay", deck_id: null },
          ],
        },
      },
      { type: "done" },
    ],
  }));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "Log my sleep, tick off reading, add $20 to the laptop fund and start a timer for the essay");

  const card = panel.locator('[data-proposal="waiting"]');
  await expect(card).toContainText("Make these 4 changes?");
  await expect(card).toContainText("Log last night: 10:45 PM to 6:50 AM, 8h 5m, Good");
  await expect(card).toContainText("“Laptop”: add $20, making $140 of $800");
  // Nothing changes before Confirm.
  expect(await all(page, "sleep_logs")).toEqual([]);
  expect(await all(page, "focus_sessions")).toEqual([]);

  await card.getByRole("button", { name: "Confirm" }).click();
  const done = panel.locator('[data-proposal="done"]');
  await expect(done).toContainText("Made 4 changes");
  expect(await all(page, "sleep_logs")).toEqual([expect.objectContaining({ night: day(-1), bed_at: "22:45", wake_at: "06:50", minutes: 485, quality: 4, deleted_at: null })]);
  expect(await all(page, "habit_checks")).toEqual([expect.objectContaining({ habit_id: "h-read", checked_on: day(0), deleted_at: null })]);
  expect((await all(page, "goals"))[0]).toMatchObject({ current_value: 140 });
  // The old value is kept first, then the new one, for the savings chart.
  expect((await all(page, "goal_entries")).map((e) => e.value).sort()).toEqual([120, 140]);
  expect(await all(page, "focus_sessions")).toEqual([expect.objectContaining({ kind: "focus", minutes: 25, label: "Essay draft: Reconstruction", assignment_id: "a-essay", stopped_at: null, deleted_at: null })]);

  await done.getByRole("button", { name: "Undo" }).click();
  await expect(panel.locator('[data-proposal="undone"]')).toContainText("Undone");
  expect((await all(page, "sleep_logs"))[0].deleted_at).not.toBeNull();
  expect((await all(page, "habit_checks"))[0].deleted_at).not.toBeNull();
  expect((await all(page, "goals"))[0]).toMatchObject({ current_value: 120 });
  expect((await all(page, "goal_entries")).every((e) => e.deleted_at !== null)).toBe(true);
  expect((await all(page, "focus_sessions"))[0].deleted_at).not.toBeNull();
});

test("a card that no longer fits changes nothing at all, and says why", async ({ page }) => {
  await setUp(page);
  await fakeAssistant(page, () => ({
    events: [
      {
        type: "proposal",
        id: "p-x",
        proposal: {
          kind: "records",
          title: "Make these 2 changes?",
          done: "Made 2 changes",
          lines: ["Log last night: 11:00 PM to 7:00 AM, 8h", "Tick off “Stretch” for today"],
          ops: [
            { op: "log-sleep", night: day(-1), bed_at: "23:00", wake_at: "07:00", quality: null },
            { op: "tick-habit", habit_id: "h-gone", date: day(0), done: true },
          ],
        },
      },
      { type: "done" },
    ],
  }));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "Log my sleep and tick off stretching");
  const card = panel.locator('[data-proposal="waiting"]');
  await card.getByRole("button", { name: "Confirm" }).click();
  await expect(card.getByRole("alert")).toHaveText("That habit is not here any more.");
  // All or nothing: the night was not logged either.
  expect(await all(page, "sleep_logs")).toEqual([]);
});

test("Not now leaves the work as it was", async ({ page }) => {
  await setUp(page);
  await fakeAssistant(page, () => ({
    events: [
      { type: "proposal", id: "p-2", proposal: { kind: "change-assignment", assignment_id: "a-essay", title: "Essay draft: Reconstruction", changes: { due_date: day(5) } } },
      { type: "done" },
    ],
  }));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "Move my essay to later in the week");
  const card = panel.locator('[data-proposal="waiting"]');
  await expect(card).toContainText("Change “Essay draft: Reconstruction”?");
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(panel.locator('[data-proposal="dismissed"]')).toContainText("Not saved");
  expect((await assignment(page, "a-essay"))?.due_date).toBe(day(2));
});

test("steps saved by the assistant go into the assignment's notes", async ({ page }) => {
  await setUp(page);
  await fakeAssistant(page, () => ({
    events: [
      {
        type: "proposal",
        id: "p-3",
        proposal: {
          kind: "save-steps",
          assignment_id: "a-essay",
          title: "Essay draft: Reconstruction",
          steps: [
            { text: "Outline the argument", minutes: 20 },
            { text: "Write the body", minutes: 60 },
          ],
        },
      },
      { type: "done" },
    ],
  }));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "Break my essay into steps");
  await panel.locator('[data-proposal="waiting"]').getByRole("button", { name: "Confirm" }).click();
  await expect(panel.locator('[data-proposal="done"]')).toContainText("Saved 2 steps");
  expect((await assignment(page, "a-essay"))?.notes).toBe("Steps:\n1. Outline the argument (20 min)\n2. Write the body (60 min)");
});

test("a refusal from the server is shown plainly, and the conversation stays after a reload", async ({ page }) => {
  await setUp(page);
  await fakeAssistant(page, (_body, n) =>
    n === 1 ? say("Start with the essay outline.") : { status: 429, json: { error: "That is the 40 requests this device gets today. Try again tomorrow.", reason: "limit" } },
  );
  let panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "What should I do first?");
  await expect(panel.locator("[data-reply]").last()).toContainText("essay outline");
  await ask(panel, "And then?");
  await expect(panel.getByRole("alert")).toContainText("40 requests this device gets today");

  await page.reload();
  panel = await openAssistant(page);
  await expect(panel.getByText("What should I do first?")).toBeVisible();
  await expect(panel.locator("[data-reply]").first()).toContainText("essay outline");
});

test("a question typed into the command palette goes to the assistant", async ({ page, isMobile }) => {
  test.skip(isMobile, "The palette's keyboard shortcut is for keyboards; the phone has the tab bar.");
  await setUp(page);
  const seen = await fakeAssistant(page, () => say("Balance the atoms, then the charges."));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Search, jump to, or ask" });
  await search.fill("how do I balance a redox equation");
  await page.getByRole("option", { name: /Ask: “how do I balance a redox equation”/ }).click();
  await expect(panel.locator("[data-reply]").last()).toContainText("Balance the atoms");
  expect(seen[0].messages.at(-1)?.content).toContain("how do I balance a redox equation");
});

test("nothing in the assistant is wider than the screen", async ({ page }) => {
  await setUp(page);
  await fakeAssistant(page, () => say("A long answer ".repeat(40)));
  const panel = await openAssistant(page);
  await turnOn(panel);
  await ask(panel, "Plan my evening.");
  await expect(panel.locator("[data-reply]").last()).toContainText("A long answer");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
});
