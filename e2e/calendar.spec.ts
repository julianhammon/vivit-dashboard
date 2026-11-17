import { expect, test, type Locator, type Page } from "@playwright/test";
import { demoSeedScript } from "../scripts/demo-data.mjs";

// The calendar, end to end, on a device holding a made-up student's week
// (scripts/demo-data.mjs): homework and tests sit on the right days, a day
// can be picked and given new homework, anything can be dragged to another
// day (with a mouse, or by pressing and holding with a finger), the week view
// shows each day's work, and tests count down.

const pad = (n: number) => String(n).padStart(2, "0");
function day(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function openSeeded(page: Page) {
  await page.goto("/setup");
  await page.waitForFunction(async () => (await indexedDB.databases()).some((d) => d.name === "vivit"));
  await page.evaluate(demoSeedScript());
  await page.goto("/calendar");
  await expect(page.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
}

/** A day of the month grid: tomorrow when it is on the grid, otherwise yesterday. */
async function nearbyDay(page: Page): Promise<string> {
  const tomorrow = day(1);
  return (await page.locator(`[data-drop-date="${tomorrow}"]`).count()) > 0 ? tomorrow : day(-1);
}

/** Press and hold with a finger, then move to a target and lift: how a phone drags. */
async function touchDrag(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error("Nothing to drag, or nowhere to drop it");
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
  await page.waitForTimeout(450);
  for (let i = 1; i <= 12; i += 1) {
    const t = i / 12;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function mouseDrag(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error("Nothing to drag, or nowhere to drop it");
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

async function dueDateOf(page: Page, title: string): Promise<string | null> {
  return page.evaluate(
    (t) =>
      new Promise<string | null>((resolve) => {
        const open = indexedDB.open("vivit");
        open.onsuccess = () => {
          const all = open.result.transaction("assignments").objectStore("assignments").getAll();
          all.onsuccess = () => resolve((all.result as { title: string; due_date: string | null }[]).find((a) => a.title === t)?.due_date ?? null);
        };
      }),
    title,
  );
}

test("homework and tests sit on the right days, and tests count down", async ({ page }) => {
  await openSeeded(page);
  // Today is picked to start with, and its list shows what is due today.
  const todayList = page.getByRole("region", { name: /^Due / }).first();
  await expect(todayList).toContainText("Problem set 4.3");
  await expect(todayList).toContainText("Read The Crucible, Act II");
  // The day buttons say how much is due.
  await expect(page.locator(`[data-drop-date="${day(0)}"] button[aria-pressed]`)).toHaveAttribute("aria-label", /3 due$/);
  // Tests and quizzes count down, the nearest first.
  const countdown = page.locator('[aria-label^="Unit 3 test: Cell respiration,"]');
  await expect(countdown).toBeVisible();
  await expect(countdown).toHaveAttribute("aria-label", /3 days/);
});

test("picking a day and adding homework makes it due that day", async ({ page }) => {
  await openSeeded(page);
  const target = await nearbyDay(page);
  await page.locator(`[data-drop-date="${target}"] button[aria-pressed]`).click();
  const list = page.locator(`section[data-drop-date="${target}"]`);
  await expect(list).toBeVisible();
  await list.getByRole("button", { name: "Add" }).click();
  const box = page.getByRole("textbox", { name: "What is due" });
  await box.fill("Read chapter 4");
  await box.press("Enter");
  await expect(box).toBeHidden();
  await expect(list).toContainText("Read chapter 4");
  expect(await dueDateOf(page, "Read chapter 4")).toBe(target);
});

test("dragging homework to another day moves it, and Undo puts it back", async ({ page, isMobile }) => {
  await openSeeded(page);
  const target = await nearbyDay(page);
  const title = "Problem set 4.3, questions 1 to 24";
  const targetDay = page.locator(`[data-drop-date="${target}"]`).first();
  if (isMobile) {
    // A phone's month shows dots; the day's list below is what a finger drags from.
    const row = page.locator(`section[data-drop-date="${day(0)}"]`).getByRole("button", { name: title });
    await touchDrag(page, row, targetDay);
  } else {
    const chip = page.locator(`[data-drop-date="${day(0)}"]`).first().getByText(/Problem set 4\.3/).first();
    await mouseDrag(page, chip, targetDay);
  }
  const moved = page.locator("[data-sonner-toast]", { hasText: "Moved" });
  await expect(moved).toBeVisible();
  await expect.poll(() => dueDateOf(page, title)).toBe(target);

  await moved.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => dueDateOf(page, title)).toBe(day(0));
});

test("the week view shows each day's work and planned minutes", async ({ page }) => {
  await openSeeded(page);
  await page.getByRole("radio", { name: "Week" }).click();
  await expect(page.locator("main")).toContainText("Problem set 4.3");
  const days = page.locator('section[data-drop-date], [data-drop-date][aria-label]');
  expect(await days.count()).toBeGreaterThanOrEqual(7);
  await expect(page.locator("main")).toContainText(/\d+\s*(h|min)/);
  // The choice is remembered on this device. The layout is saved a moment after it changes.
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByRole("radio", { name: "Week" })).toHaveAttribute("aria-checked", "true");
});

test("nothing on the calendar is wider than the screen", async ({ page }) => {
  await openSeeded(page);
  for (const view of ["Month", "Week"]) {
    await page.getByRole("radio", { name: view }).click();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(wide, `${view} view spills sideways`).toBe(false);
  }
});
