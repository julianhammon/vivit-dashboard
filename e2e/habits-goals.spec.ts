import { expect, test, type Page } from "@playwright/test";

// Habits and goals, end to end, on a device that has been set up: a habit is
// added and ticked off (on its page and on Today), a streak and strength
// show, past days can be filled in; a number goal counts up and is reached;
// a steps goal moves along with each step; and it all stays after a reload.

// Every test also fails on any error the page throws, hydration mismatches included.
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message.split(/\r?\n/)[0]));
});
test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page) ?? [], "errors thrown in the page").toEqual([]);
});

const pad = (n: number) => String(n).padStart(2, "0");
function day(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A device set up with a name and no homework yet. */
async function setUp(page: Page) {
  await page.goto("/setup");
  await page.getByRole("textbox", { name: "Name" }).fill("Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  // No courses picked: the courses step can be skipped.
  await page.getByRole("button", { name: "Skip for now" }).click();
  if (await page.getByRole("heading", { name: "Put it on your phone" }).isVisible()) await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/$/);
}

const DAY_MS = 86_400_000;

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

/** The fields every record starts with, dated `daysAgo` days back. */
function record(daysAgo = 0) {
  const stamp = new Date(Date.now() - daysAgo * DAY_MS).toISOString();
  return { source: "local", external_id: null, read_only: false, created_at: stamp, updated_at: stamp, deleted_at: null };
}

/** "Run", every day since five days ago, done yesterday and the day before: a two-day streak, open today. */
const RUN = {
  habits: [{ id: "h-run", name: "Run", days: 127, position: 0, ...record(5) }],
  habit_checks: [day(-1), day(-2)].map((checked_on) => ({ habit_id: "h-run", checked_on, ...record(1) })),
};

async function addHabit(page: Page, name: string) {
  await page.getByRole("button", { name: "Add habit" }).first().click();
  await page.getByRole("textbox", { name: "Habit name" }).fill(name);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Habit name" })).toBeHidden();
}

test("a habit is added, ticked off, and stays ticked after a reload", async ({ page }) => {
  await setUp(page);
  await page.goto("/habits");
  await expect(page.getByRole("heading", { name: "Habits and goals", level: 1 })).toBeVisible();
  await addHabit(page, "Stretch");
  const tick = page.getByRole("checkbox", { name: "Stretch" }).first();
  await expect(tick).toHaveAttribute("aria-checked", "false");
  await tick.click();
  await expect(tick).toHaveAttribute("aria-checked", "true");
  const row = page.locator("main li", { hasText: "Stretch" }).first();
  await expect(row).toContainText(/1\s*day/i);
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Stretch" }).first()).toHaveAttribute("aria-checked", "true");
});

test("a streak counts days in a row, warns when it is at risk, and grows when ticked", async ({ page }) => {
  await setUp(page);
  await seed(page, RUN);
  await page.goto("/habits");
  const row = page.locator("main li", { hasText: "Run" }).first();
  await expect(row).toContainText(/2\s*days/i);
  await expect(row).toContainText("streak at risk");
  await expect(row).toContainText(/% strong/);
  await page.getByRole("checkbox", { name: "Run" }).first().click();
  await expect(row).toContainText(/3\s*days/i);
  await expect(row).not.toContainText("streak at risk");
});

test("Today lists the habits due, and ticking one there counts", async ({ page }) => {
  await setUp(page);
  await page.goto("/habits");
  await addHabit(page, "Read 20 minutes");
  // As a person would: it is in the list before anything else happens.
  await expect(page.getByRole("checkbox", { name: "Read 20 minutes" }).first()).toBeVisible();
  await page.goto("/");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Habits", exact: true }) }).first();
  await expect(card).toContainText("Read 20 minutes");
  await card.getByRole("checkbox").first().click();
  await expect(card.getByRole("checkbox").first()).toHaveAttribute("aria-checked", "true");
  await expect(card).toContainText("1 of 1");
});

test("Needs attention lists a streak that breaks if today is missed, under Life, and ticking it there counts", async ({ page }) => {
  await setUp(page);
  // Needs attention shows once there is homework.
  const reading = { id: "a-read", course_id: null, title: "Read chapter 4", kind: "reading", notes: null, url: null, due_date: day(1), due_time: null, estimate_min: 30, status: "todo", completed_at: null, ...record() };
  await seed(page, { ...RUN, assignments: [reading] });
  await page.goto("/");
  const attention = page.locator("section", { has: page.getByRole("heading", { name: "Needs attention" }) }).first();
  await expect(attention).toContainText("Life · 1");
  await expect(attention).toContainText("2-day streak");
  await attention.getByRole("checkbox", { name: "Run" }).click();
  await expect(attention).not.toContainText("Life · ");
  // The Habits card agrees, and it stays after a reload.
  const habits = page.locator("section", { has: page.getByRole("heading", { name: "Habits", exact: true }) }).first();
  await expect(habits).toContainText("1 of 1");
  await page.reload();
  await expect(page.locator("section", { has: page.getByRole("heading", { name: "Habits", exact: true }) }).first()).toContainText("1 of 1");
  // Taking the tick back puts it under Life again.
  await page.goto("/habits");
  await page.getByRole("checkbox", { name: "Run" }).first().click();
  await expect(page.getByRole("checkbox", { name: "Run" }).first()).toHaveAttribute("aria-checked", "false");
  await page.goto("/");
  await expect(page.locator("section", { has: page.getByRole("heading", { name: "Needs attention" }) }).first()).toContainText("Life · 1");
});

test("a number goal counts up with +1 and is reached at its target", async ({ page }) => {
  await setUp(page);
  await page.goto("/habits");
  await page.getByRole("button", { name: "Add goal" }).first().click();
  await page.locator("#goal-title").fill("Read 3 books");
  await page.locator("#goal-unit").fill("books");
  await page.locator("#goal-target").fill("3");
  await page.getByRole("button", { name: "Add goal", exact: true }).last().click();
  const card = page.locator('[data-goal="Read 3 books"]');
  await expect(card).toContainText("0 of 3 books");
  await card.getByRole("button", { name: "Add one to Read 3 books" }).click();
  await expect(card).toContainText("1 of 3 books");
  await card.getByRole("textbox", { name: "New value for Read 3 books" }).fill("3");
  await card.getByRole("button", { name: "Update" }).click();
  await expect(page.locator('[data-reached="Read 3 books"]')).toBeVisible();
  await expect(page.locator('[data-goal="Read 3 books"]')).toHaveCount(0);
});

test("a steps goal with a deadline moves along with each step, and says if it is on track", async ({ page }) => {
  await setUp(page);
  await page.goto("/habits");
  await page.getByRole("button", { name: "Add goal" }).first().click();
  await page.locator("#goal-title").fill("Apply to colleges");
  await page.getByRole("radio", { name: "Steps" }).click();
  await page.locator("#goal-steps").fill("Pick 5 colleges\nAsk for 2 recommendation letters\nWrite the essay");
  await page.locator("#goal-deadline").fill(day(60));
  await page.getByRole("button", { name: "Add goal", exact: true }).last().click();
  const card = page.locator('[data-goal="Apply to colleges"]');
  await expect(card).toContainText("0 of 3 steps done");
  await card.getByRole("checkbox", { name: /Pick 5 colleges/ }).click();
  await expect(card).toContainText("1 of 3 steps done");
  await expect(card).toContainText("33%");
  await expect(card).toContainText("60 days left");
  await expect(card.locator("[data-pace]")).toHaveAttribute("data-pace", /ahead|on track/);
  await page.reload();
  await expect(page.locator('[data-goal="Apply to colleges"]')).toContainText("1 of 3 steps done");
  // On Today too.
  await page.goto("/");
  await expect(page.locator("main")).toContainText("Apply to colleges");
});

test("nothing on Habits and goals is wider than the screen", async ({ page }) => {
  await setUp(page);
  await page.goto("/habits");
  await addHabit(page, "Work out");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
});
