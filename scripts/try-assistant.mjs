// Asks the real assistant one question, the way the panel does, and prints
// what streams back: the text, any proposal, and the events in order. For
// checking a deployment end to end. It costs a couple of cents and counts
// toward the month's cap and the device's daily limit.
//
//   VIVIT_ACCESS_CODE=... node scripts/try-assistant.mjs https://vivit-dashboard.vercel.app "Plan my evening."

import { randomUUID } from "node:crypto";

const base = (process.argv[2] ?? "http://localhost:3230").replace(/\/$/, "");
const question = process.argv[3] ?? "What is due this week, and what should I start with?";
const code = process.env.VIVIT_ACCESS_CODE;
if (!code) {
  console.error("Set VIVIT_ACCESS_CODE to the assistant's access code.");
  process.exit(2);
}

const pad = (n) => String(n).padStart(2, "0");
const now = new Date();
const day = (offset) => {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const context = {
  today: day(0),
  time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  view: "Today",
  focus: null,
};
const weekday = now.toLocaleDateString("en-US", { weekday: "long" });
const item = (id, title, course, kind, offset, due_time, estimate_min) => ({ id, title, course, kind, due_date: day(offset), due_time, estimate_min, status: "todo", notes: null });
const snapshot = {
  courses: [
    { name: "Chemistry", code: "CHM" },
    { name: "Biology", code: "BIO" },
    { name: "US History", code: "HIS" },
  ],
  assignments: [
    item("a-1", "Lab report: Titration", "Chemistry", "homework", -1, "23:59", 40),
    item("a-2", "Essay draft: Reconstruction", "US History", "project", 2, null, 120),
    item("a-3", "Unit 3 test: Cell respiration", "Biology", "test", 3, "08:00", 60),
  ],
  habits: [{ name: "Read 20 minutes", days: "Every day", due_today: true, done_today: false, streak: 4 }],
  goals: [],
  decks: [],
};

const started = Date.now();
const res = await fetch(`${base}/api/assistant`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    code,
    device: randomUUID(),
    context,
    snapshot,
    messages: [{ role: "user", content: `[${weekday} ${context.today}, ${context.time} (${context.timezone}). On screen: Today.]\n${question}` }],
  }),
});
if (!res.ok || !res.body) {
  console.error(`Refused: ${res.status} ${await res.text()}`);
  process.exit(1);
}

let buffer = "";
let text = "";
const kinds = [];
const decoder = new TextDecoder();
for await (const chunk of res.body) {
  buffer += decoder.decode(chunk, { stream: true });
  let newline;
  while ((newline = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    kinds.push(event.type);
    if (event.type === "text") text += event.text;
    else if (event.type === "status") console.log(`(${event.text})`);
    else if (event.type === "proposal") console.log(`[proposal: ${event.proposal.kind}] ${JSON.stringify(event.proposal).slice(0, 300)}`);
    else if (event.type === "open") console.log(`[open: ${JSON.stringify(event.target)}]`);
    else if (event.type === "error") console.log(`[error: ${event.message}]`);
  }
}
console.log(`\n${text}\n`);
console.log(`events: ${[...new Set(kinds)].join(", ")}; ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(kinds.includes("done") && text.trim() ? 0 : 1);
