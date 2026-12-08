import { expect, test, type Locator, type Page } from "@playwright/test";

// The AI's answers are stood in for at the network. Once the app's service worker
// controls a page, Playwright cannot always see its requests, so these tests run
// without one; the install and offline check (scripts/check-pwa.mjs) covers it.
test.use({ serviceWorkers: "block" });

// Study, end to end, on a device that has been set up: flashcards are made
// from pasted notes or a photo (the AI is mocked: no real AI calls), looked
// over and kept as a deck only when the student says so; the deck is listed,
// opened, changed and quizzed on; a test coming up gets cards made for it;
// and it all stays after a reload.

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
/** "Fri, Nov 20", as the app writes a date. */
function shortDate(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.toLocaleDateString("en-US", { weekday: "short" })}, ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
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

/** Puts records straight into the app's database. */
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

/** How many records a table of the app's database holds, removed ones included. */
async function rows(page: Page, store: string): Promise<number> {
  return page.evaluate(async (store) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("vivit");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const n = await new Promise<number>((resolve, reject) => {
      const req = db.transaction(store).objectStore(store).count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return n;
  }, store);
}

function record() {
  const stamp = new Date().toISOString();
  return { source: "local", external_id: null, read_only: false, created_at: stamp, updated_at: stamp, deleted_at: null };
}

const BIOLOGY = { id: "c-bio", name: "Biology", code: "BIO", position: 0, ...record() };
const CELL_TEST = {
  id: "a-cell",
  course_id: "c-bio",
  title: "Cell test",
  notes: null,
  kind: "test",
  due_date: day(3),
  due_time: null,
  estimate_min: null,
  status: "todo",
  completed_at: null,
  url: null,
  ...record(),
};

// What the mocked AI answers: five cards on cells.
const RESULT = {
  deck_name: "Cell organelles",
  note: "These cover the main parts of a cell and what each one does.",
  cards: [
    { front: "Which organelle makes most of a cell's ATP?", back: "The mitochondrion", distractors: ["The ribosome", "The Golgi apparatus", "The vacuole"] },
    { front: "Where are proteins made?", back: "On ribosomes", distractors: ["In the vacuole", "In the cell wall", "In the lysosome"] },
    {
      front: "What does the cell membrane control?",
      back: "What goes in and out of the cell",
      distractors: ["How fast the cell divides", "Which genes are switched on", "How much light the cell takes in"],
    },
    { front: "What holds the cell's DNA?", back: "The nucleus", distractors: ["The cytoplasm", "The cell membrane", "The ribosome"] },
    { front: "What do chloroplasts do?", back: "Turn light into food by photosynthesis", distractors: ["Break down old cell parts", "Store water", "Copy the DNA"] },
  ],
};
const ANSWERS = new Map(RESULT.cards.map((c) => [c.front, c.back]));
const NOTES = "Mitochondria make ATP. Ribosomes make proteins. The membrane controls what goes in and out. The nucleus holds the DNA.";
const CODE = "STUDY-1234";

type Sent = { text?: string; topic?: string; image?: { data: string; type: string }; code?: string | null; device?: string };

/**
 * Answers flashcard requests the way the server would: the code built into the app
 * or one that was handed out gets the cards, and a wrong one is turned away. With
 * `handedOutOnly`, the built-in code is turned away too, as when it is switched off.
 */
async function mockCards(page: Page, handedOutOnly = false): Promise<Sent[]> {
  const sent: Sent[] = [];
  await page.route("**/api/study/cards", async (route) => {
    const body = route.request().postDataJSON() as Sent;
    sent.push(body);
    if (body.code !== CODE && (handedOutOnly || body.code !== "VIVIT-OPEN")) return route.fulfill({ status: 401, json: { error: "That access code is not right.", reason: "code" } });
    return route.fulfill({ json: RESULT });
  });
  return sent;
}

const notesDialog = (page: Page) => page.getByRole("dialog", { name: "Flashcards from notes" });
const deckDialog = (page: Page) => page.getByRole("dialog", { name: "Flashcard deck" });
const quizDialog = (page: Page) => page.getByRole("dialog", { name: "Quiz" });

async function openStudy(page: Page) {
  await page.goto("/study");
  await expect(page.getByRole("heading", { name: "Study", level: 1 })).toBeVisible();
}

/** Opens a deck from its card on the Study page. */
async function openTile(page: Page, title: string) {
  await page.locator(`[data-deck="${title}"] button`).first().click();
  await expect(deckDialog(page)).toContainText(title);
}

/** Types an access code when the dialog asks for one. Every device has one built in, so usually it does not. */
async function saveCode(dialog: Locator, code = CODE) {
  const box = dialog.getByRole("textbox", { name: "Access code" });
  if (!(await box.isVisible())) return;
  await box.fill(code);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(box).toBeHidden();
}

async function makeCards(dialog: Locator) {
  await dialog.getByRole("textbox", { name: "Your notes" }).fill(NOTES);
  await dialog.getByRole("button", { name: "Make cards" }).click();
  await expect(dialog.getByText("Made by AI (Claude). Check each card before you keep it.")).toBeVisible();
}

/** Answers the quiz's current question, rightly or not, and goes on. */
async function answer(quiz: Locator, right: boolean) {
  const prompt = (await quiz.locator("[data-question]").innerText()).trim();
  const correct = ANSWERS.get(prompt) ?? "";
  expect(correct, `an answer for “${prompt}”`).not.toBe("");
  const options = quiz.getByRole("group", { name: "Answers" }).getByRole("button");
  if (right) await options.filter({ hasText: correct }).click();
  else await options.filter({ hasNotText: correct }).first().click();
  return { prompt, correct };
}

async function next(quiz: Locator) {
  await quiz.getByRole("button", { name: /^(Next|See the score)$/ }).click();
}

test("flashcards from pasted notes: a code only if the built-in one is off, looking the cards over, and keeping all but one as a deck", async ({ page }) => {
  await setUp(page);
  const sent = await mockCards(page, true);
  await openStudy(page);
  await expect(page.locator("main")).toContainText("Turn your notes into flashcards");

  await page.getByRole("button", { name: "Make flashcards", exact: true }).first().click();
  const dialog = notesDialog(page);
  // Every device has a code built in, so there is nothing to type first.
  await expect(dialog.getByRole("textbox", { name: "Access code" })).toHaveCount(0);
  await dialog.getByRole("textbox", { name: "Your notes" }).fill(NOTES);

  // Here the built-in code is switched off: the dialog asks for one, and the notes stay.
  await dialog.getByRole("button", { name: "Make cards" }).click();
  await expect(dialog).toContainText("Flashcards from notes use the AI. Enter the access code you were given.");
  await expect(dialog.getByRole("button", { name: "Make cards" })).toBeDisabled();

  // A wrong code is turned away, said plainly, and asked for again.
  await saveCode(dialog, "WRONG-CODE");
  await dialog.getByRole("button", { name: "Make cards" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("That access code is not right.");
  await expect(dialog.getByRole("textbox", { name: "Access code" })).toBeVisible();

  await saveCode(dialog);
  await dialog.getByRole("button", { name: "Make cards" }).click();
  await expect(dialog.getByText("Made by AI (Claude). Check each card before you keep it.")).toBeVisible();
  const request = sent.at(-1);
  expect(request?.code).toBe(CODE);
  expect(request?.device).toMatch(/^[0-9a-f-]{36}$/);
  expect(request?.text).toBe(NOTES);
  expect(request?.image).toBeUndefined();

  // Nothing is saved until Keep is pressed.
  expect(await rows(page, "decks")).toBe(0);
  await expect(dialog.locator("#notes-deck")).toHaveValue("Cell organelles");
  await expect(dialog.getByRole("checkbox")).toHaveCount(5);
  await dialog.getByRole("checkbox", { name: /chloroplasts/ }).uncheck();
  await expect(dialog).toContainText("4 of 5 ticked");
  await dialog.getByRole("button", { name: "Keep 4 cards" }).click();

  // The new deck opens.
  const deck = deckDialog(page);
  await expect(deck).toContainText("Cell organelles");
  await expect(deck).toContainText("4 cards");
  await deck.getByRole("button", { name: "Close" }).click();
  await expect(deck).toBeHidden();

  const tile = page.locator('[data-deck="Cell organelles"]');
  await expect(tile).toContainText("4 cards");
  // New cards are due for review straight away.
  await expect(page.locator("main")).toContainText("4 cards to review.");

  // Still there after a reload, and the code is remembered.
  await page.reload();
  await expect(page.locator('[data-deck="Cell organelles"]')).toContainText("4 cards");
  await openTile(page, "Cell organelles");
  await expect(deck.getByRole("button", { name: /Which organelle makes most of a cell's ATP\?\s*The mitochondrion/ })).toBeVisible();
  await expect(deck).not.toContainText("chloroplasts");
  await deck.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Make flashcards", exact: true }).first().click();
  await expect(notesDialog(page).getByRole("textbox", { name: "Your notes" })).toBeVisible();
  await expect(notesDialog(page).getByRole("textbox", { name: "Access code" })).toHaveCount(0);
});

test("closing before Keep saves nothing", async ({ page }) => {
  await setUp(page);
  await mockCards(page);
  await openStudy(page);
  await page.getByRole("button", { name: "Make flashcards", exact: true }).first().click();
  const dialog = notesDialog(page);
  await saveCode(dialog);
  await makeCards(dialog);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  expect(await rows(page, "decks")).toBe(0);
  expect(await rows(page, "cards")).toBe(0);
  await expect(page.locator("[data-deck]")).toHaveCount(0);
});

test("a test coming up gets flashcards made for it, then a quiz on them to the score", async ({ page }) => {
  await setUp(page);
  await seed(page, { courses: [BIOLOGY], assignments: [CELL_TEST] });
  const sent = await mockCards(page);
  await openStudy(page);

  const row = page.locator('[data-upcoming="Cell test"]');
  await expect(row).toContainText("Biology");
  await expect(row).toContainText("3");
  await row.getByRole("button", { name: "Make flashcards for Cell test" }).click();

  // It says what the cards are for, and tells the AI.
  const dialog = notesDialog(page);
  const topic = `Cell test, Biology ${shortDate(3)}`;
  await expect(dialog.locator("#notes-topic")).toHaveValue(topic);
  await expect(dialog).toContainText("For Cell test");
  await saveCode(dialog);
  await makeCards(dialog);
  expect(sent.at(-1)?.topic).toBe(topic);
  await expect(dialog.getByRole("radio", { name: "Biology" })).toHaveAttribute("aria-checked", "true");
  await dialog.getByRole("button", { name: "Keep 5 cards" }).click();

  const deck = deckDialog(page);
  await expect(deck).toContainText("BIO");
  await expect(deck).toContainText("For Cell test");
  await deck.getByRole("button", { name: "Quiz", exact: true }).click();

  // Five questions. The first is answered wrongly: struck through in grey, the right one marked in gold.
  const quiz = quizDialog(page);
  await expect(quiz).toContainText("1 of 5");
  const missed = await answer(quiz, false);
  await expect(quiz).toContainText(`Not quite. The answer is ${missed.correct}.`);
  await expect(quiz.locator('[data-answer="picked"]')).toHaveCSS("text-decoration-line", "line-through");
  await expect(quiz.locator('[data-answer="picked"]')).toHaveCSS("color", "rgb(138, 138, 138)");
  await expect(quiz.locator('[data-answer="right"]')).toHaveText(missed.correct);
  await expect(quiz.locator('[data-answer="right"]')).toHaveCSS("border-top-color", "rgb(233, 180, 0)");
  await next(quiz);
  for (let i = 2; i <= 5; i += 1) {
    await expect(quiz).toContainText(`${i} of 5`);
    await answer(quiz, true);
    await expect(quiz).toContainText("Right.");
    await next(quiz);
  }

  await expect(quiz.locator("[data-score]")).toHaveText("4 of 5");
  await expect(quiz).toContainText(missed.prompt);
  await quiz.getByRole("button", { name: "Again" }).click();
  await expect(quiz).toContainText("1 of 5");
  await expect(quiz.locator("[data-question]")).toBeVisible();
  await quiz.getByRole("button", { name: "Close" }).click();
  await expect(quiz).toBeHidden();

  // The test now has cards made for it, and stays that way after a reload.
  await expect(row.getByRole("button", { name: "Quiz me on Cell test" })).toBeVisible();
  await expect(page.locator('[data-deck="Cell organelles"]')).toContainText("For Cell test");
  await page.reload();
  await page.locator('[data-upcoming="Cell test"]').getByRole("button", { name: "Quiz me on Cell test" }).click();
  await expect(quizDialog(page)).toContainText("1 of 5");
});

/** A new card's spaced-repetition memory: never reviewed, due now. */
const fresh = () => ({ due: new Date().toISOString(), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0, last_review: null });

const VOCAB = {
  decks: [{ id: "d-vocab", title: "Vocab", course_id: null, assignment_id: null, position: 0, ...record() }],
  cards: [
    { id: "k1", deck_id: "d-vocab", front: "el perro", back: "the dog", distractors: ["the cat", "the bird", "the horse"], position: 0, ...fresh(), ...record() },
    { id: "k2", deck_id: "d-vocab", front: "el gato", back: "the cat", distractors: ["the dog", "the fish", "the cow"], position: 1, ...fresh(), ...record() },
    { id: "k3", deck_id: "d-vocab", front: "la casa", back: "the house", distractors: ["the car", "the school", "the street"], position: 2, ...fresh(), ...record() },
  ],
};

test("a deck's cards are changed and removed, and the deck renamed and removed, with undo", async ({ page }) => {
  await setUp(page);
  await seed(page, VOCAB);
  await openStudy(page);
  await expect(page.locator('[data-deck="Vocab"]')).toContainText("3 cards");
  await openTile(page, "Vocab");
  const deck = deckDialog(page);
  await expect(deck).toContainText("3 cards");

  // Change a card, wrong answers included.
  await deck.getByRole("button", { name: /el perro/ }).click();
  await deck.getByRole("textbox", { name: "Answer", exact: true }).fill("the dog, a pet");
  await deck.getByRole("textbox", { name: "Wrong answer 1" }).fill("the wolf");
  await deck.getByRole("button", { name: "Save", exact: true }).click();
  await expect(deck.getByRole("button", { name: /el perro\s*the dog, a pet/ })).toBeVisible();

  // Remove a card, take it back, remove it again.
  await deck.getByRole("button", { name: /el gato/ }).click();
  await deck.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(deck).toContainText("2 cards");
  await page.locator("[data-sonner-toast]", { hasText: "Card removed" }).getByRole("button", { name: "Undo" }).click();
  await expect(deck).toContainText("3 cards");
  await deck.getByRole("button", { name: /el gato/ }).click();
  await deck.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(deck).toContainText("2 cards");

  // Rename it.
  await deck.getByRole("button", { name: "Rename" }).click();
  await deck.getByRole("textbox", { name: "Deck name" }).fill("Spanish vocab");
  await deck.getByRole("button", { name: "Save", exact: true }).click();
  await expect(deck.locator("header")).toContainText("Spanish vocab");
  await deck.getByRole("button", { name: "Close" }).click();

  // All of it stays after a reload.
  await page.reload();
  const tile = page.locator('[data-deck="Spanish vocab"]');
  await expect(tile).toContainText("2 cards");
  await openTile(page, "Spanish vocab");
  await deck.getByRole("button", { name: /el perro/ }).click();
  await expect(deck.getByRole("textbox", { name: "Wrong answer 1" })).toHaveValue("the wolf");

  // Remove the deck, then take it back.
  await deck.getByRole("button", { name: "Remove this deck" }).click();
  await expect(page.locator("[data-deck]")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("Getting started");
  await page.locator("[data-sonner-toast]", { hasText: "Removed “Spanish vocab”" }).getByRole("button", { name: "Undo" }).click();
  await expect(page.locator('[data-deck="Spanish vocab"]')).toContainText("2 cards");
});

/** Width and height of a JPEG, from its frame header. */
function jpegSize(base64: string): { width: number; height: number } {
  const b = Buffer.from(base64, "base64");
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xc2) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error("not a JPEG");
}

test("a photo of a page is shrunk to 1600 px and sent as a JPEG", async ({ page }) => {
  await setUp(page);
  const sent = await mockCards(page);
  await openStudy(page);
  // A 2400 by 1800 picture of a page of notes, as a PNG.
  const png = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 2400;
    canvas.height = 1800;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    ctx.font = "64px serif";
    for (let i = 0; i < 18; i += 1) ctx.fillText(`${i + 1}. Mitochondria make ATP for the cell.`, 80, 140 + i * 90);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b as Blob), "image/png"));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    return btoa(text);
  });

  await page.getByRole("button", { name: "Make flashcards", exact: true }).first().click();
  const dialog = notesDialog(page);
  await saveCode(dialog);
  await dialog.locator('input[type="file"]').setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(dialog.getByRole("img", { name: "The photo to make cards from" })).toBeVisible();
  await dialog.getByRole("button", { name: "Make cards" }).click();
  await expect(dialog.getByText("Made by AI (Claude). Check each card before you keep it.")).toBeVisible();

  const image = sent.at(-1)?.image;
  expect(image?.type).toBe("image/jpeg");
  expect(image?.data.startsWith("/9j/")).toBe(true);
  expect(jpegSize(image?.data ?? "")).toEqual({ width: 1600, height: 1200 });
  expect(sent.at(-1)?.text).toBeUndefined();
});

/** Anything in the view or an open panel that reaches past the screen's edges, or scrolls sideways. */
async function tooWide(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const out: string[] = [];
    if (document.documentElement.scrollWidth > width) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
    for (const el of document.querySelectorAll("main *, [role=dialog] *")) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const name = `${el.tagName.toLowerCase()} “${(el.textContent ?? "").trim().slice(0, 40)}”`;
      if (box.left < -1 || box.right > width + 1) out.push(`${name} spans ${Math.round(box.left)} to ${Math.round(box.right)}`);
      const sideways = getComputedStyle(el).overflowX;
      if ((sideways === "auto" || sideways === "scroll") && !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.scrollWidth > el.clientWidth + 1) {
        out.push(`${name} scrolls sideways`);
      }
    }
    return out.slice(0, 8);
  });
}

test("nothing on Study or its panels is wider than a phone's screen", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await setUp(page);
  const long = "Pneumonoultramicroscopicsilicovolcanoconiosis-is-a-lung-disease-caused-by-fine-silica-dust";
  await seed(page, {
    courses: [BIOLOGY],
    assignments: [{ ...CELL_TEST, title: "Unit 4 test on cells, tissues, organs and the systems they make up" }],
    decks: [{ ...VOCAB.decks[0], title: "A deck with a rather long name for a narrow phone screen", course_id: "c-bio", assignment_id: "a-cell" }],
    cards: [{ ...VOCAB.cards[0], front: `What is ${long}?`, back: long }, VOCAB.cards[1], VOCAB.cards[2]],
  });
  await mockCards(page);
  await openStudy(page);
  await expect(page.locator("[data-deck]")).toHaveCount(1);
  expect(await tooWide(page), "the page").toEqual([]);

  await page.locator("[data-deck] button").first().click();
  const deck = deckDialog(page);
  await deck.getByRole("button", { name: /Pneumono/ }).click();
  await expect(deck.getByRole("textbox", { name: "Wrong answer 1" })).toBeVisible();
  expect(await tooWide(page), "the deck").toEqual([]);

  await deck.getByRole("button", { name: "Quiz", exact: true }).click();
  const quiz = quizDialog(page);
  await expect(quiz.locator("[data-question]")).toBeVisible();
  await quiz.getByRole("group", { name: "Answers" }).getByRole("button").first().click();
  expect(await tooWide(page), "the quiz").toEqual([]);
  await quiz.getByRole("button", { name: "Close" }).click();
  await expect(quiz).toBeHidden();

  await page.getByRole("button", { name: "Make flashcards", exact: true }).first().click();
  const dialog = notesDialog(page);
  expect(await tooWide(page), "the notes panel").toEqual([]);
  await saveCode(dialog);
  await makeCards(dialog);
  expect(await tooWide(page), "the cards to look over").toEqual([]);
});
