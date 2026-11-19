import { expect, test, type Page } from "@playwright/test";
import { demoSeedScript } from "../scripts/demo-data.mjs";

// Campus XP, end to end, on a device that has been set up: a student just
// starting has three challenges anyone can do and every badge to earn;
// finishing homework earns XP and a badge, announced once at the top, and
// taking it back takes both away; a month of workouts sets this week's
// challenge, and every badge and challenge is dated the day it was reached;
// Today and the status bar show the level; and with a made-up student's
// months of data nothing is wider than the screen.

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
function dateFrom(offset: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d;
}
function day(offset: number): string {
  const d = dateFrom(offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** "Nov 19", as the badges write it. */
const shortDay = (offset: number) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(dateFrom(offset));
/** Days since this week's Monday: 0 on a Monday, 6 on a Sunday. */
const sinceMonday = () => (new Date().getDay() + 6) % 7;

/** A device set up with a name and nothing else yet. */
async function setUp(page: Page) {
  await page.goto("/setup");
  await page.getByRole("textbox", { name: "Name" }).fill("Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  if (await page.getByRole("heading", { name: "Put it on your phone" }).isVisible()) await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/$/);
}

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

/** The fields every record starts with. */
function record() {
  const stamp = new Date().toISOString();
  return { source: "local", external_id: null, read_only: false, created_at: stamp, updated_at: stamp, deleted_at: null };
}

/** A finished workout on a day, at five past midnight plus some minutes, so one today is never in the future. */
function workout(id: string, offset: number, minute = 5) {
  const start = dateFrom(offset);
  start.setHours(offset === 0 ? 0 : 17, minute, 0, 0);
  const end = new Date(start.getTime() + 45 * 60_000);
  return { id, name: "Push day", started_at: start.toISOString(), ended_at: end.toISOString(), notes: null, routine_id: null, ...record() };
}

/** True when no scrolling column on the page is wider than the screen. */
function fitsTheScreen(page: Page) {
  return page.evaluate(() => [...document.querySelectorAll(".scroll-y")].every((e) => e.scrollWidth <= e.clientWidth + 1));
}

test("a student just starting: level 1, three challenges anyone can do, and every badge to earn", async ({ page }, testInfo) => {
  await setUp(page);

  // Today has the level and the week's challenges.
  const card = page.locator("[data-xp-today]");
  await expect(card).toContainText("Level 1");
  await expect(card).toContainText("100 XP to level 2");
  await expect(page.locator("main [data-challenge]")).toHaveCount(3);
  if (testInfo.project.name === "laptop") await expect(page.locator("[data-status-level='1']")).toContainText("Level 1");

  // Today stays alive behind the XP page, so look only at what is on screen.
  await card.click();
  await expect(page).toHaveURL(/\/xp$/);
  await expect(page.getByRole("heading", { name: "Campus XP", level: 1 })).toBeVisible();
  await expect(page.locator("main")).toContainText("Level 1, 100 XP to level 2.");
  await expect(page.locator("[data-level]")).toContainText("0 of 100 XP to level 2");
  await expect(page.locator("[data-challenge='focus_minutes']:visible")).toContainText("Focus for 1 hour");
  await expect(page.locator("[data-challenge='study_days']:visible")).toContainText("Study on 3 days");
  await expect(page.locator("[data-challenge='sleep_nights']:visible")).toContainText("Log sleep on 3 nights");
  await expect(page.locator("[data-badge]")).toHaveCount(20);
  await expect(page.locator("[data-badge][data-earned]")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("Nothing yet this week.");
  expect(await fitsTheScreen(page), "nothing wider than the screen").toBe(true);
});

test("finishing homework earns XP and a dated badge, said once at the top; taking it back takes both away", async ({ page }) => {
  await setUp(page);
  await seed(page, {
    assignments: [
      { id: "a-xp", course_id: null, title: "Bio worksheet", notes: null, kind: "homework", due_date: day(1), due_time: null, estimate_min: 30, status: "todo", completed_at: null, url: null, ...record() },
    ],
  });
  await page.goto("/homework");
  await page.getByRole("checkbox", { name: "Bio worksheet" }).first().click();

  // The toast with its Undo comes first; the badge waits for it to go, at the top, letting taps through.
  await expect(page.locator("[data-sonner-toast]", { hasText: "Done: Bio worksheet" })).toBeVisible();
  const news = page.locator("[data-xp-news]");
  await expect(news).toContainText("Badge: Off the list", { timeout: 15_000 });
  await expect(news).toContainText("+50 XP");
  expect(await news.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe("none");

  // 20 for finishing, 10 for being early, 50 for the badge, dated today.
  await page.goto("/xp");
  await expect(page.locator("[data-level]")).toContainText("80 of 100 XP to level 2");
  const badge = page.locator("[data-badge='first-done']");
  await expect(badge).toHaveAttribute("data-earned", "true");
  await expect(badge).toContainText(`Earned ${shortDay(0)}`);
  await expect(page.locator("[data-source='homework']")).toContainText("30 XP");
  await expect(page.locator("[data-earned='first-done']")).toContainText("Today");

  // After a reload it is all still there, and the badge is not announced again.
  await page.reload();
  await expect(badge).toHaveAttribute("data-earned", "true");
  await page.waitForTimeout(1500);
  await expect(news).toHaveCount(0);

  // Taken back: the XP and the badge go with it.
  await page.goto("/homework");
  await page.getByRole("button", { name: /^Show 1/ }).click();
  await page.getByRole("checkbox", { name: "Bio worksheet" }).first().click();
  await expect(page.getByRole("checkbox", { name: "Bio worksheet" }).first()).toHaveAttribute("aria-checked", "false");
  await page.goto("/xp");
  await expect(page.locator("[data-level]")).toContainText("0 of 100 XP to level 2");
  await expect(badge).not.toHaveAttribute("data-earned", "true");
});

test("a month of workouts sets this week's challenge; finished, it is worth 50 XP, and every badge carries its day", async ({ page }) => {
  await setUp(page);
  // Three workouts a week, Monday, Wednesday and Friday, for the four weeks before this one; then three today.
  const monday = sinceMonday();
  const workouts = [];
  for (let week = 1; week <= 4; week += 1) for (const extra of [0, 2, 4]) workouts.push(workout(`w-${week}-${extra}`, -(monday + 7 * week) + extra));
  for (let k = 0; k < 3; k += 1) workouts.push(workout(`w-now-${k}`, 0, 5 + k));
  await seed(page, { workouts });

  await page.goto("/xp");
  const challenge = page.locator("[data-challenge='workouts']");
  await expect(challenge).toContainText("Work out 3 times");
  await expect(challenge).toHaveAttribute("data-done", "true");
  await expect(challenge).toContainText("Done, +50 XP");

  // 15 workouts (600), First rep and Challenge accepted (100), and a challenge done in each of the last four weeks (200).
  await expect(page.locator("[data-level]")).toContainText("900 XP in all");
  await expect(page.locator("[data-badge='first-workout']")).toContainText(`Earned ${shortDay(-(monday + 28))}`);
  // The first challenge was the week after: two workouts were enough then, done by its Wednesday.
  await expect(page.locator("[data-badge='challenge-1']")).toContainText(`Earned ${shortDay(-(monday + 21) + 2)}`);
  await expect(page.locator("[data-badge='sweep']")).not.toHaveAttribute("data-earned", "true");

  // This week: three workouts and the challenge, in the chart's table of numbers.
  await expect(page.locator("[data-xp-weeks] table")).toContainText("170 XP, 1 of 3 challenges done");
  await expect(page.locator("[data-xp-weeks]").getByRole("img")).toBeVisible();
});

test("with months of a made-up student's data, Campus XP fits the screen", async ({ page }) => {
  await page.goto("/setup");
  await page.waitForFunction(async () => (await indexedDB.databases()).some((d) => d.name === "vivit"));
  await page.evaluate(demoSeedScript());
  await page.goto("/xp");
  await expect(page.locator("[data-challenge]")).toHaveCount(3);
  await expect(page.locator("[data-challenge='homework_on_time']")).toContainText("assignments on time");
  await expect(page.locator("[data-badge='cards-100']")).toHaveAttribute("data-earned", "true");
  await expect(page.locator("[data-earned]").first()).toBeVisible();
  await expect(page.locator("[data-xp-weeks]").getByRole("img")).toBeVisible();
  expect(await fitsTheScreen(page), "nothing wider than the screen on Campus XP").toBe(true);
  await page.goto("/");
  await expect(page.locator("[data-xp-today]")).toBeVisible();
  expect(await fitsTheScreen(page), "nothing wider than the screen on Today").toBe(true);
});
