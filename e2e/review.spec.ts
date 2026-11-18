import { expect, test, type Page } from "@playwright/test";

// Spaced repetition in a browser: cards due for review, answering them (and
// taking an answer back), mastery rising on Study and Today, a test at risk
// in Needs attention until its cards are known, and quiz scores kept.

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
const stamp = new Date().toISOString();
const record = { source: "local", external_id: null, read_only: false, created_at: stamp, updated_at: stamp, deleted_at: null };
const fresh = { due: stamp, stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0, last_review: null };

/** A biology test in three days, with a deck of four new cards for it, and one homework item so Today shows Needs attention. */
const WEEK = {
  courses: [{ id: "c-bio", name: "Biology", code: "BIO", position: 0, ...record }],
  assignments: [
    { id: "a-test", course_id: "c-bio", title: "Cell test", kind: "test", notes: null, url: null, due_date: day(3), due_time: "08:00:00", estimate_min: 60, status: "todo", completed_at: null, ...record },
    { id: "a-hw", course_id: "c-bio", title: "Read chapter 4", kind: "reading", notes: null, url: null, due_date: day(1), due_time: null, estimate_min: 30, status: "todo", completed_at: null, ...record },
  ],
  decks: [{ id: "d-cell", title: "Cells", course_id: "c-bio", assignment_id: "a-test", position: 0, ...record }],
  cards: [
    ["What makes ATP in the cell?", "Mitochondria", ["Ribosomes", "Nucleus", "Golgi body"]],
    ["What holds the cell's DNA?", "The nucleus", ["The cytoplasm", "The cell wall", "A vacuole"]],
    ["What makes proteins?", "Ribosomes", ["Lysosomes", "Mitochondria", "Chloroplasts"]],
    ["What controls what enters the cell?", "The cell membrane", ["The nucleolus", "The cell wall", "The cytoskeleton"]],
  ].map(([front, back, distractors], position) => ({ id: `card-${position}`, deck_id: "d-cell", front, back, distractors, position, ...fresh, ...record })),
};

async function setUp(page: Page) {
  await page.goto("/setup");
  await page.getByRole("textbox", { name: "Name" }).fill("Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  if (await page.getByRole("heading", { name: "Put it on your phone" }).isVisible()) await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.evaluate(async (stores) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("vivit");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction(Object.keys(stores), "readwrite");
    for (const [store, rows] of Object.entries(stores)) for (const row of rows as object[]) tx.objectStore(store).put(row);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, WEEK);
}

async function readAll(page: Page, store: string) {
  return page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("vivit");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const rows = await new Promise<Record<string, unknown>[]>((resolve) => {
      const all = db.transaction(name).objectStore(name).getAll();
      all.onsuccess = () => resolve(all.result as Record<string, unknown>[]);
    });
    db.close();
    return rows;
  }, store);
}

const review = (page: Page) => page.getByRole("dialog", { name: "Review flashcards" });

/** Answers the card on screen: show it, then the grade. */
async function answer(page: Page, grade: "Again" | "Hard" | "Good" | "Easy") {
  await review(page).getByRole("button", { name: "Show answer" }).click();
  await review(page).getByRole("button", { name: new RegExp(`^${grade},`) }).click();
}

test("due cards are reviewed: each answer schedules the card, a missed one comes back, and Undo takes an answer back", async ({ page }) => {
  await setUp(page);
  await page.goto("/study");
  await expect(page.locator("main")).toContainText("4 cards to review.");
  await page.locator("[data-review-banner]").getByRole("button", { name: "Review" }).click();

  await expect(review(page).locator("[data-left]")).toHaveText("4 left");
  await expect(review(page).locator("[data-front]")).toBeVisible();
  await review(page).getByRole("button", { name: "Show answer" }).click();
  await expect(review(page).locator("[data-back]")).toBeVisible();
  // Each grade says when the card would come back.
  await expect(review(page).getByRole("button", { name: /^Good, back in \S+/ })).toBeVisible();
  await review(page).getByRole("button", { name: /^Again,/ }).click();
  // Missed: it comes round again, so there are still four to go.
  await expect(review(page).locator("[data-left]")).toHaveText("4 left");

  // A new card answered Good comes back in minutes, in this sitting; Easy puts it off for days.
  await answer(page, "Easy");
  await expect(review(page).locator("[data-left]")).toHaveText("3 left");
  // Taking it back shows that card again, answer and all.
  await review(page).getByRole("button", { name: "Undo last answer" }).click();
  await expect(review(page).locator("[data-left]")).toHaveText("4 left");
  await expect(review(page).locator("[data-back]")).toBeVisible();
  await review(page).getByRole("button", { name: /^Easy,/ }).click();

  for (let i = 0; i < 3; i += 1) await answer(page, "Easy");
  await expect(review(page).locator("[data-review-done]")).toContainText("answered");

  const cards = await readAll(page, "cards");
  expect(cards.every((c) => (c.reps as number) >= 1)).toBe(true);
  const reviews = (await readAll(page, "card_reviews")).filter((r) => !r.deleted_at);
  expect(reviews).toHaveLength(5);
  expect((await readAll(page, "card_reviews")).filter((r) => r.deleted_at)).toHaveLength(1);
});

test("a test whose cards are not known is at risk on Today, and mastery rises as they are learned", async ({ page }) => {
  await setUp(page);
  await page.goto("/");
  const attention = page.locator("section", { has: page.getByRole("heading", { name: "Needs attention" }) }).first();
  await expect(attention).toContainText("At risk · 1");
  await expect(attention.locator("[data-reason]")).toContainText("0% known");
  await expect(page.locator("section", { has: page.getByRole("heading", { name: "Next test" }) }).first()).toContainText("0% known");
  await expect(page.locator("[data-review-today]")).toContainText("4 cards are due for review.");

  // Learn them from Today's Flashcards card.
  await page.locator("[data-review-today]").getByRole("button", { name: "Review" }).click();
  for (let i = 0; i < 4; i += 1) await answer(page, "Easy");
  await review(page).getByRole("button", { name: "Done" }).click();

  await expect(attention).not.toContainText("At risk");
  await expect(page.locator("[data-review-today]")).toHaveCount(0);
  await page.goto("/study");
  const known = page.locator('[data-upcoming="Cell test"] [data-mastery]');
  await expect(known).toBeVisible();
  const value = Number((await known.getAttribute("data-mastery"))?.replace("%", ""));
  expect(value).toBeGreaterThanOrEqual(60);
  await expect(page.locator("main")).toContainText("Nothing to review right now.");
});

test("a quiz's score is kept and shown on its deck", async ({ page }) => {
  await setUp(page);
  await page.goto("/study");
  await page.getByRole("button", { name: "Quiz on Cells" }).click();
  const quiz = page.getByRole("dialog").filter({ hasText: "Quiz: Cells" });
  for (let i = 0; i < 4; i += 1) {
    // Any answer will do: the score is what is being checked.
    await quiz.getByRole("group", { name: "Answers" }).getByRole("button").first().click();
    await quiz.getByRole("button", { name: /^(Next|See the score)$/ }).click();
  }
  await expect(quiz.locator("[data-score]")).toBeVisible();
  await quiz.getByRole("button", { name: "Done" }).click();
  await expect(page.locator('[data-deck="Cells"]')).toContainText(/last quiz \d\/4/);
  expect(await readAll(page, "quiz_attempts")).toHaveLength(1);
});

test("nothing in a review is wider than the screen", async ({ page }) => {
  await setUp(page);
  await page.goto("/study");
  await page.locator("[data-review-banner]").getByRole("button", { name: "Review" }).click();
  await review(page).getByRole("button", { name: "Show answer" }).click();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
});
