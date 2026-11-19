import { expect, test, type Page } from "@playwright/test";
import { demoSeedScript } from "../scripts/demo-data.mjs";

// Level Up and Workouts, end to end, on a device that has been set up: a
// routine starts a workout, sets are ticked off with a rest between, and the
// next workout sets a record; a night's sleep is logged, charted and
// changed; a savings goal is added to and keeps every amount for its chart;
// habits show months of history, for all of them or one; weights can be
// shown in kilograms; and with a made-up student's months of data nothing is
// wider than the screen. Everything stays after a reload.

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

/** A device set up with a name and nothing else yet. */
async function setUp(page: Page) {
  await page.goto("/setup");
  await page.getByRole("textbox", { name: "Name" }).fill("Tester");
  await page.getByRole("button", { name: "Continue" }).click();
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

/** True when no scrolling column on the page is wider than the screen. */
function fitsTheScreen(page: Page) {
  return page.evaluate(() => [...document.querySelectorAll(".scroll-y")].every((e) => e.scrollWidth <= e.clientWidth + 1));
}

test("a workout from a routine: sets ticked off, a rest between, and a record the next time", async ({ page }) => {
  await setUp(page);
  await page.goto("/workouts");
  await expect(page.getByRole("heading", { name: "Workouts", level: 1 })).toBeVisible();

  // A routine: bench press, two sets of five at 135 lb.
  await page.getByRole("button", { name: "New", exact: true }).click();
  const editor = page.getByRole("dialog");
  await editor.getByLabel("Name", { exact: true }).fill("Push day");
  await editor.getByLabel("Exercise 1", { exact: true }).fill("Bench press");
  await editor.getByLabel("Exercise 1 sets").fill("2");
  await editor.getByLabel("Exercise 1 reps").fill("5");
  await editor.getByLabel("Exercise 1 weight").fill("135");
  await editor.getByRole("button", { name: "Save routine" }).click();
  await expect(editor).toBeHidden();
  await expect(page.locator('[data-routine="Push day"]')).toContainText("1 exercise · 2 sets");

  // Started from the routine, the sets are filled in; ticking one starts the rest timer.
  await page.getByRole("button", { name: "Start Push day" }).click();
  const panel = page.getByRole("dialog");
  await expect(panel.locator('[data-exercise="Bench press"]')).toBeVisible();
  await expect(panel.getByLabel("Set 1 weight in lb")).toHaveValue("135");
  await panel.getByRole("checkbox", { name: "Set 1 done" }).click();
  await expect(panel.getByRole("checkbox", { name: "Set 1 done" })).toHaveAttribute("aria-checked", "true");
  await expect(panel.locator("[data-rest]")).toContainText("Rest");
  await panel.getByRole("checkbox", { name: "Set 2 done" }).click();
  await panel.locator("[data-finish]").click();
  await expect(panel).toBeHidden();
  await expect(page.locator("[data-workout]")).toHaveCount(1);
  await expect(page.locator("[data-workout]").first()).toContainText("2 sets");
  await expect(page.locator('[data-best="Bench press"]')).toContainText("135 lb");

  // The next time, a heavier first set beats every workout before it.
  await page.getByRole("button", { name: "Start Push day" }).click();
  await panel.getByLabel("Set 1 weight in lb").fill("145");
  await panel.getByRole("checkbox", { name: "Set 1 done" }).click();
  await expect(panel.locator("[data-record]")).toHaveCount(1);
  await panel.getByRole("checkbox", { name: "Set 2 done" }).click();
  await panel.locator("[data-finish]").click();
  await expect(panel).toBeHidden();

  await page.reload();
  await expect(page.locator("[data-workout]")).toHaveCount(2);
  await expect(page.locator("[data-workout]").first()).toContainText("1 PR");
  await expect(page.locator('[data-best="Bench press"]')).toContainText("145 lb");

  // Level Up counts it in this week's bar.
  await page.goto("/level-up");
  await expect(page.locator("[data-workouts-card]")).toContainText("2 workouts in the last 8 weeks.");
});

test("a night's sleep is logged, charted, changed, and kept", async ({ page }) => {
  await setUp(page);
  await page.goto("/level-up");
  await expect(page.getByRole("heading", { name: "Level Up", level: 1 })).toBeVisible();
  const card = page.locator("[data-sleep-card]");
  await expect(card).toContainText("Last night is not logged yet.");

  await page.getByRole("button", { name: "Log sleep" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Night of")).toHaveValue(day(-1));
  await dialog.getByLabel("Went to bed").fill("23:15");
  await dialog.getByLabel("Woke up").fill("07:05");
  await expect(dialog.locator("[data-sleep-total]")).toContainText("7h 50m");
  await dialog.getByRole("radio", { name: "Good" }).click();
  await dialog.getByRole("button", { name: "Log sleep" }).click();
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("Last night 7h 50m");

  // Last night's bar has a tooltip, and the chart's table says the same.
  const chart = card.getByRole("img", { name: "Sleep, the last 14 nights" });
  const box = await chart.boundingBox();
  if (!box) throw new Error("The sleep chart is not on screen.");
  await chart.click({ position: { x: box.width - 6, y: box.height / 2 } });
  await expect(card.locator("[data-tip]")).toContainText("7h 50m");
  await expect(card.getByRole("row").last()).toContainText("7h 50m, 11:15 PM to 7:05 AM · Good");

  // Times that cannot be right are caught before saving.
  await card.getByRole("button", { name: /Last night 7h 50m/ }).click();
  await dialog.getByLabel("Woke up").fill("23:20");
  await expect(dialog.locator("[data-sleep-total]")).toContainText("less than half an hour");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeVisible();

  // Changed, and kept after a reload.
  await dialog.getByLabel("Woke up").fill("07:35");
  await expect(dialog.locator("[data-sleep-total]")).toContainText("8h 20m");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.locator("[data-sleep-card]")).toContainText("Last night 8h 20m");
  await expect(page.getByText("Sleeping 8h 20m a night, on average.")).toBeVisible();
});

test("a savings goal is added to, keeps every amount, and is charted", async ({ page }) => {
  await setUp(page);
  // Saved toward over two weeks: three amounts on three days.
  await seed(page, {
    goals: [
      { id: "g-bike", title: "Save for a bike", measure: "money", exercise: null, unit: null, start_value: 0, target_value: 300, current_value: 120, deadline: null, note: null, achieved_at: null, ...record(14) },
    ],
    goal_entries: [
      [20, 14],
      [80, 7],
      [120, 2],
    ].map(([value, back], i) => ({ id: `ge-${i}`, goal_id: "g-bike", value, at: new Date(Date.now() - back * DAY_MS).toISOString(), ...record(back) })),
  });
  await page.goto("/level-up");
  const saving = page.locator('[data-saving="Save for a bike"]');
  await expect(saving).toContainText("$120 of $300 saved");
  await expect(saving.getByRole("img", { name: "Save for a bike: saved over time" })).toBeVisible();

  await saving.getByRole("button", { name: "Add $10 to Save for a bike" }).click();
  await expect(saving).toContainText("$130 of $300 saved");
  await saving.getByLabel("Amount to add to Save for a bike").fill("45.50");
  await saving.getByRole("button", { name: "Add", exact: true }).click();
  await expect(saving).toContainText("$175.50 of $300 saved");

  await page.reload();
  await expect(page.locator('[data-saving="Save for a bike"]')).toContainText("$175.50 of $300 saved");
  const kept = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("vivit");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const count = open.result.transaction("goal_entries").objectStore("goal_entries").index("goal_id").count("g-bike");
          count.onsuccess = () => resolve(count.result);
          count.onerror = () => reject(count.error);
        };
      }),
  );
  expect(kept, "the three amounts from before and today's two").toBe(5);

  // A new one starts on money, from Level Up.
  await page.getByRole("button", { name: "Add a savings goal" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radio", { name: "Saving" })).toHaveAttribute("aria-checked", "true");
  await dialog.getByLabel("Goal", { exact: true }).fill("Concert tickets");
  await dialog.getByLabel("Saved so far ($)").fill("20");
  await dialog.getByLabel("Target ($)").fill("150");
  await dialog.getByRole("button", { name: "Add goal" }).click();
  await expect(page.locator('[data-saving="Concert tickets"]')).toContainText("$20 of $150 saved");
});

test("habits show months of history, for all of them or one", async ({ page }) => {
  await setUp(page);
  // "Run", every day since ten days ago, done on the last eight of them.
  await seed(page, {
    habits: [{ id: "h-run", name: "Run", days: 127, position: 0, ...record(10) }],
    habit_checks: [1, 2, 3, 4, 5, 6, 7, 8].map((back) => ({ habit_id: "h-run", checked_on: day(-back), ...record(back) })),
  });
  await page.goto("/level-up");
  const history = page.locator("[data-habit-history]");
  await expect(history).toContainText("Done on 80% of the days habits were due.");

  await history.getByRole("radio", { name: "Run" }).click();
  await expect(history).toContainText("Run: done on 80% of the days it was due.");
  // The arrow keys move through the days: today is still open; a week ago it was done.
  const grid = history.getByRole("img", { name: /Run, day by day/ });
  await grid.focus();
  await expect(history.locator("[data-tip]")).toContainText("not done yet");
  await page.keyboard.press("ArrowLeft");
  await expect(history.locator("[data-tip]")).toContainText(/: done$/);
});

test("weights can be shown in kilograms", async ({ page }) => {
  await setUp(page);
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Kilograms" }).click();
  await expect(page.getByRole("radio", { name: "Kilograms" })).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(page.getByRole("radio", { name: "Kilograms" })).toHaveAttribute("aria-checked", "true");
  await page.goto("/workouts");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("kg");
});

test("Log sleep and Start a workout are in the command palette", async ({ page, isMobile }) => {
  test.skip(isMobile, "The palette's keyboard shortcut is for keyboards; the phone has the tab bar.");
  await setUp(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search, jump to, or ask" }).fill("log sleep");
  await page.getByRole("option", { name: /Log sleep/ }).click();
  await expect(page.getByRole("dialog").getByLabel("Went to bed")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search, jump to, or ask" }).fill("start a workout");
  await page.getByRole("option", { name: /Start a workout/ }).click();
  await expect(page.getByRole("button", { name: "Empty workout" })).toBeVisible();
});

test("with months of a student's data, Level Up and Workouts fit the screen", async ({ page }) => {
  await page.goto("/setup");
  await page.waitForFunction(async () => (await indexedDB.databases()).some((d) => d.name === "vivit"));
  await page.evaluate(demoSeedScript());
  await page.goto("/level-up");
  await expect(page.locator("[data-sleep-card]")).toContainText("Last night");
  await expect(page.locator("[data-habit-history]").getByRole("img")).toBeVisible();
  await expect(page.locator('[data-saving="Save for a laptop"]').getByRole("img")).toBeVisible();
  await expect(page.locator('[data-lift-goal="Bench 185"]')).toContainText("Bench press: best");
  await expect(page.locator('[data-project="Apply to colleges"]')).toContainText("Next:");
  expect(await fitsTheScreen(page), "nothing wider than the screen on Level Up").toBe(true);
  await page.goto("/workouts");
  await expect(page.locator("[data-workout]").first()).toBeVisible();
  expect(await fitsTheScreen(page), "nothing wider than the screen on Workouts").toBe(true);
});
