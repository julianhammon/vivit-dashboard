import { expect, test, type Page } from "@playwright/test";

// The focus timer in a browser, with Playwright's stand-in clock: a session
// counts down on Study and in the pill on every page, takes five more
// minutes, keeps time through a reload, says when time is up and offers a
// break, counts the minutes when stopped early, and does not announce an end
// late when the app was closed through it.

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message.split(/\r?\n/)[0]));
});
test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page) ?? [], "errors thrown in the page").toEqual([]);
});

/** Wednesday, 3:00 PM on the test machine's clock. */
const START = new Date(2026, 10, 18, 15, 0, 0);

async function setUp(page: Page) {
  await page.clock.install({ time: START });
  await page.goto("/setup");
  await page.getByRole("textbox", { name: "Name" }).fill("Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  if (await page.getByRole("heading", { name: "Put it on your phone" }).isVisible()) await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/study");
}

async function startFocus(page: Page, minutes: 15 | 25 | 50) {
  const idle = page.locator("[data-focus-idle]");
  await idle.getByRole("radio", { name: `${minutes} min` }).click();
  await idle.getByRole("button", { name: "Start focus" }).click();
  await expect(page.locator('[data-focus-running="focus"]')).toBeVisible();
}

const countdown = (page: Page) => page.locator("[data-focus-running] [data-countdown]");

test("a focus session counts down on Study and in the pill, takes five more minutes, and keeps time through a reload", async ({ page }) => {
  await setUp(page);
  await startFocus(page, 25);
  await expect(countdown(page)).toHaveText(/^2[45]:\d\d$/);

  await page.clock.runFor("10:00");
  await expect(countdown(page)).toHaveText(/^1[45]:\d\d$/);
  // The pill shows it on every page: in the status bar, or the top bar on a phone.
  await page.goto("/homework");
  await expect(page.locator("[data-focus-pill]:visible")).toContainText(/1[45]:\d\d/);
  await page.goto("/study");

  await page.locator("[data-focus-running]").getByRole("button", { name: "5 min" }).click();
  await expect(countdown(page)).toHaveText(/^(19|20):\d\d$/);

  // Worked out from when it started, so a reload changes nothing.
  await page.reload();
  await expect(countdown(page)).toHaveText(/^(19|20):\d\d$/);
});

test("when time is up the timer says so and offers a break, and the minutes count", async ({ page }) => {
  await setUp(page);
  await startFocus(page, 15);
  await page.clock.runFor("15:02");
  await expect(page.getByText("Time is up")).toBeVisible();
  await expect(page.locator("[data-break-offer]")).toContainText("Your 15-minute focus ended at 3:15 PM.");
  await expect(page.locator("[data-focus-totals]")).toContainText("Today 15 min");

  await page.getByRole("button", { name: "Start break" }).click();
  await expect(page.locator('[data-focus-running="break"]')).toBeVisible();
  await expect(countdown(page)).toHaveText(/^[45]:\d\d$/);
  await page.clock.runFor("05:02");
  await expect(page.getByText("Break is over")).toBeVisible();
});

test("stopping early counts the minutes focused so far", async ({ page }) => {
  await setUp(page);
  await startFocus(page, 25);
  await page.clock.runFor("12:30");
  await page.locator("[data-focus-running]").getByRole("button", { name: "Stop" }).click();
  await expect(page.getByText("Focus stopped")).toBeVisible();
  await expect(page.locator("[data-focus-idle]")).toBeVisible();
  await expect(page.locator("[data-focus-totals]")).toContainText("Today 12 min");
});

test("a session that ended while the app was closed is not announced late, but the break is still offered", async ({ page }) => {
  await setUp(page);
  await startFocus(page, 15);
  // The app is closed, and opened again five minutes after the session ended.
  await page.goto("about:blank");
  await page.clock.fastForward("20:00");
  await page.goto("/study");
  await expect(page.locator("[data-break-offer]")).toContainText("Your 15-minute focus ended at 3:15 PM.");
  await expect(page.getByText("Time is up")).toHaveCount(0);
});

test("nothing is wider than the screen while a session runs", async ({ page }) => {
  await setUp(page);
  await startFocus(page, 25);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(wide).toBe(false);
});
