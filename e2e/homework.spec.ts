import { expect, test, type Page } from "@playwright/test";

// Homework, end to end: a new device is set up, homework is added by typing it
// the way a student would say it, finished, taken back, removed, and it all
// survives a reload, because it is saved in the browser's own database.

// Every test also fails on any error the page throws, hydration mismatches included.
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  // The first line is the message; the rest is React's long explanation.
  page.on("pageerror", (error) => errors.push(error.message.split(/\r?\n/)[0]));
});
test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page) ?? [], "errors thrown in the page").toEqual([]);
});

async function setUp(page: Page) {
  await page.goto("/");
  await expect(page).toHaveURL(/\/setup$/);
  await page.getByRole("textbox", { name: "Name" }).fill("Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Biology", exact: true }).click();
  await page.getByRole("button", { name: "Chemistry", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // On a device without the app installed, the last step says how to install it.
  const finish = page.getByRole("button", { name: "Finish" });
  if (await page.getByRole("heading", { name: "Put it on your phone" }).isVisible()) await finish.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Good", { exact: false }).first()).toContainText("Tester");
}

async function addByTyping(page: Page, line: string) {
  await page.getByRole("button", { name: "Add assignment" }).first().click();
  const box = page.getByRole("textbox", { name: "What is due" });
  await box.fill(line);
  await box.press("Enter");
  await expect(box).toBeHidden();
}

test("a new device is set up first, with a name and courses", async ({ page }) => {
  await setUp(page);
  await page.goto("/settings");
  await expect(page.locator("#s-name")).toHaveValue("Tester");
  await expect(page.getByText("Saved on this device only", { exact: false })).toBeVisible();
});

test("homework typed in a line is read, listed and kept after a reload", async ({ page }) => {
  await setUp(page);
  await addByTyping(page, "chem lab due friday 5pm ~40m");
  await page.goto("/homework");
  const row = page.locator("main li", { hasText: "Chem lab" }).first();
  await expect(row).toContainText("CHM");
  await expect(row).toContainText("40 min");
  await expect(row).toContainText("5:00 PM");

  await page.reload();
  await expect(page.locator("main li", { hasText: "Chem lab" }).first()).toBeVisible();
});

test("finishing homework, taking it back, and removing it with undo", async ({ page }) => {
  await setUp(page);
  await addByTyping(page, "bio worksheet due tomorrow ~30m");
  await page.goto("/homework");
  const row = page.locator("main li", { hasText: "Bio worksheet" }).first();
  await expect(row).toContainText("BIO");

  // Finish it: it says so, with a way back.
  await row.getByRole("checkbox", { name: "Bio worksheet" }).click();
  const done = page.locator("[data-sonner-toast]", { hasText: "Done: Bio worksheet" });
  await expect(done).toBeVisible();
  await done.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("checkbox", { name: "Bio worksheet" }).first()).toHaveAttribute("aria-checked", "false");

  // Finish it for real: it moves to Done, and stays there after a reload.
  await page.getByRole("checkbox", { name: "Bio worksheet" }).first().click();
  await page.reload();
  await page.getByRole("button", { name: /^Show 1/ }).click();
  await expect(page.getByRole("checkbox", { name: "Bio worksheet" }).first()).toHaveAttribute("aria-checked", "true");

  // Remove it from its editor: it says so, and Undo brings it back.
  await page.locator("main li", { hasText: "Bio worksheet" }).first().getByRole("button", { name: /Bio worksheet/ }).last().click();
  await page.getByRole("button", { name: "Delete" }).click();
  const removed = page.locator("[data-sonner-toast]", { hasText: "Removed" });
  await expect(removed).toBeVisible();
  await expect(page.locator("main li", { hasText: "Bio worksheet" })).toHaveCount(0);
  await removed.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("main li", { hasText: "Bio worksheet" }).first()).toBeVisible();
});

test("Today shows what needs attention from real homework", async ({ page }) => {
  await setUp(page);
  await addByTyping(page, "chem quiz due today");
  await addByTyping(page, "history essay due in 3 days ~2h");
  await page.goto("/");
  const main = page.locator("main");
  await expect(main).toContainText("Chem quiz");
  await expect(main).toContainText("History essay");
  await expect(main).toContainText(/Two things need you|One thing needs you|things need you/);
});

test("nothing is wider than the screen", async ({ page }) => {
  await setUp(page);
  for (const path of ["/", "/homework", "/calendar", "/settings"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(wide, `${path} spills sideways`).toBe(false);
  }
});
