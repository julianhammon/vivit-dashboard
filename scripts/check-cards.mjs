// The flashcard quality check the plan asks for before the feature ships:
// flashcards from notes, on a small fixed set of passages from an open dataset
// (eval/cards/set.json), checked by fixed rules. It calls the real AI, so it
// costs a few cents a passage and counts toward the month's cap.
//
//   VIVIT_ACCESS_CODE=... node scripts/check-cards.mjs http://localhost:3230
//
// For each passage the cards must:
//   - come back at all, between 5 and 40 of them;
//   - each have a question and an answer, and three wrong answers;
//   - offer four different options in a quiz (no wrong answer equal to the right one);
//   - not ask the same question twice;
//   - be grounded: at least 80% of answers share most of their words with the passage.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";

const base = (process.argv[2] ?? "http://localhost:3230").replace(/\/$/, "");
const code = process.env.VIVIT_ACCESS_CODE;
if (!code) {
  console.error("Set VIVIT_ACCESS_CODE to the assistant's access code.");
  process.exit(2);
}

const set = JSON.parse(readFileSync(new URL("../eval/cards/set.json", import.meta.url), "utf8"));
const cacheDir = new URL("../eval/cards/.cache/", import.meta.url);
mkdirSync(cacheDir, { recursive: true });
const device = randomUUID();

/** One passage from the dataset, fetched once and kept in the ignored cache folder. */
async function passage(row) {
  const file = new URL(`${row.offset}.json`, cacheDir);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const { dataset, config, split } = set.source;
  const url = `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(dataset)}&config=${config}&split=${split}&offset=${row.offset}&length=1`;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const res = await fetch(url).catch(() => null);
    const body = res?.ok ? await res.json().catch(() => null) : null;
    const found = body?.rows?.[0]?.row;
    if (found?.context) {
      const value = { title: found.title, context: found.context };
      writeFileSync(file, JSON.stringify(value));
      return value;
    }
    await new Promise((r) => setTimeout(r, attempt * 3000));
  }
  throw new Error(`could not fetch row ${row.offset} from the dataset`);
}

const STOP = new Set("that this with from were which their there they them then than have been into also more most such when what where while about after before other some these those only over under between because during each very will would could should".split(" "));
const words = (text) => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => (w.length >= 4 || /\d/.test(w)) && !STOP.has(w));

/** Whether most of an answer's words are in the passage. */
function grounded(answer, source) {
  const want = words(answer);
  if (want.length === 0) return true;
  const have = new Set(words(source));
  const hits = want.filter((w) => have.has(w) || have.has(w.replace(/s$/, "")) || have.has(`${w}s`)).length;
  return hits / want.length >= 0.5;
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
let failures = 0;
let total = 0;

console.log(`Flashcards from notes, checked on ${set.rows.length} passages (${set.source.dataset}, ${set.source.license})\n`);
for (const row of set.rows) {
  const { context } = await passage(row);
  const started = Date.now();
  const res = await fetch(`${base}/api/study/cards`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: context, topic: `${row.subject}: ${row.title}`, code, device }),
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const body = await res.json().catch(() => null);
  const cards = body?.cards ?? [];
  const checks = [
    ["answered", res.ok, res.ok ? "" : `${res.status} ${body?.error ?? ""}`],
    ["5 to 40 cards", cards.length >= 5 && cards.length <= 40, `${cards.length}`],
    ["question and answer on each", cards.every((c) => c.front?.trim() && c.back?.trim()), ""],
    ["three wrong answers on each", cards.every((c) => c.distractors?.length === 3), `${cards.filter((c) => c.distractors?.length === 3).length} of ${cards.length}`],
    ["four different options", cards.every((c) => new Set([c.back, ...c.distractors].map((o) => o.trim().toLowerCase())).size === 1 + c.distractors.length), ""],
    ["no repeated questions", new Set(cards.map((c) => c.front.trim().toLowerCase())).size === cards.length, ""],
    ["answers grounded in the passage", cards.filter((c) => grounded(c.back, context)).length >= 0.8 * cards.length, `${cards.filter((c) => grounded(c.back, context)).length} of ${cards.length}`],
    ["no wrong answer equal to the right one", cards.every((c) => !c.distractors.some((d) => same(d, c.back))), ""],
  ];
  total += 1;
  const failed = checks.filter(([, ok]) => !ok);
  if (failed.length) failures += 1;
  console.log(`${failed.length ? "FAIL" : "pass"}  ${row.subject}: ${row.title}  (${cards.length} cards, ${seconds} s, "${body?.deck_name ?? ""}")`);
  for (const [label, ok, detail] of checks) console.log(`        ${ok ? "ok  " : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (cards[0]) console.log(`        e.g.  ${cards[0].front}  ->  ${cards[0].back}`);
}

console.log(failures === 0 ? `\nAll ${total} passages pass.` : `\n${failures} of ${total} passages FAILED.`);
process.exit(failures === 0 ? 0 : 1);
