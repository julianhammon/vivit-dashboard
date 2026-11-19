// Captures the app at phone, tablet and desktop sizes, then joins them into
// one overview image. It drives a headless Edge or Chrome over the DevTools
// protocol, so it needs no dependencies beyond Node 22+ and sharp (already
// installed with Next.js).
//
//   node scripts/screenshots.mjs <base url> <prefix>
//   node scripts/screenshots.mjs http://localhost:3230 m1
//   node scripts/screenshots.mjs http://localhost:3231 m2 --seed
//   node scripts/screenshots.mjs http://localhost:3231 m2-homework --seed --path=/homework
//
// --seed fills the browser's database with a made-up student's week first
// (scripts/demo-data.mjs); without it a fresh browser lands on setup.
// --path picks the page; Today by default.
// --click=<css selector> clicks that element once the page is up, like a
// button that opens a dialog or starts a timer.
// --chat shows the assistant with a sample conversation (no AI is called),
// opening it as a drawer on screens too narrow to dock it.
// --scroll=<css selector> scrolls that element to the top of the screen first.
// --only=phone,desktop takes just those sizes (no overview unless all three are there).
// --out=<folder> writes somewhere other than docs/screenshots, for a quick look.
//
// Output goes to docs/screenshots/<prefix>-{phone,phone-landscape,tablet,desktop,overview}.png.
// Each shot also prints the size of the ribbon and the tabs it found, which
// grow on touch screens.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { demoChatScript, demoSeedScript } from "./demo-data.mjs";

const base = process.argv[2] ?? "http://localhost:3230";
const prefix = process.argv[3] ?? "shot";
const seed = process.argv.includes("--seed");
const pagePath = process.argv.find((a) => a.startsWith("--path="))?.slice("--path=".length) ?? "/";
// --week opens the calendar on its week view, the way a device that chose it last time would.
const week = process.argv.includes("--week");
const chat = process.argv.includes("--chat");
const click = process.argv.find((a) => a.startsWith("--click="))?.slice("--click=".length) ?? null;
const scrollTo = process.argv.find((a) => a.startsWith("--scroll="))?.slice("--scroll=".length) ?? null;
const only = process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length).split(",") ?? null;
const outDir = process.argv.find((a) => a.startsWith("--out="))?.slice("--out=".length) ?? "docs/screenshots";

const SHOTS = [
  { name: "phone", width: 393, height: 852, scale: 2, touch: true },
  { name: "phone-landscape", width: 852, height: 393, scale: 2, touch: true },
  { name: "tablet", width: 820, height: 1180, scale: 2, touch: true },
  { name: "desktop", width: 1440, height: 900, scale: 2, touch: false },
];

const browser = [
  process.env.BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((candidate) => candidate && existsSync(candidate));

if (!browser) throw new Error("No Chromium-based browser found. Set BROWSER_PATH to one.");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const port = 9400 + (process.pid % 400);
const profile = path.join(os.tmpdir(), `vivit-screenshots-${process.pid}`);
const endpoint = `http://127.0.0.1:${port}`;

const child = spawn(
  browser,
  [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "about:blank",
  ],
  { stdio: "ignore" },
);

async function waitForBrowser() {
  for (let attempt = 0; attempt < 75; attempt += 1) {
    try {
      if ((await fetch(`${endpoint}/json/version`)).ok) return;
    } catch {
      // Not listening yet.
    }
    await sleep(200);
  }
  throw new Error("The browser did not start.");
}

/** A minimal DevTools protocol client: send a command, await its result. */
function connect(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const pending = new Map();
    let nextId = 0;

    socket.onerror = () => reject(new Error("Could not connect to the browser."));
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      const waiter = pending.get(message.id);
      if (!waiter) return;
      pending.delete(message.id);
      if (message.error) waiter.reject(new Error(message.error.message));
      else waiter.resolve(message.result);
    };
    socket.onopen = () =>
      resolve({
        send(method, params = {}) {
          return new Promise((res, rej) => {
            nextId += 1;
            pending.set(nextId, { resolve: res, reject: rej });
            socket.send(JSON.stringify({ id: nextId, method, params }));
          });
        },
        close: () => socket.close(),
      });
  });
}

try {
  await waitForBrowser();
  await mkdir(outDir, { recursive: true });

  for (const shot of SHOTS.filter((s) => !only || only.includes(s.name))) {
    const target = await (await fetch(`${endpoint}/json/new?about:blank`, { method: "PUT" })).json();
    const page = await connect(target.webSocketDebuggerUrl);

    await page.send("Emulation.setDeviceMetricsOverride", {
      width: shot.width,
      height: shot.height,
      deviceScaleFactor: shot.scale,
      mobile: shot.touch,
    });
    if (shot.touch) await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await page.send("Page.enable");
    if (seed) {
      // The app makes its database the first time it opens; then fill it.
      await page.send("Page.navigate", { url: `${base}/setup` });
      await sleep(3000);
      const seeded = await page.send("Runtime.evaluate", { expression: demoSeedScript(), awaitPromise: true, returnByValue: true });
      if (seeded.exceptionDetails) throw new Error(`Seeding failed: ${seeded.exceptionDetails.exception?.description}`);
    }
    if (week) {
      if (!seed) {
        await page.send("Page.navigate", { url: `${base}/setup` });
        await sleep(1500);
      }
      // The interface state the app keeps on each device (UI_STORAGE_KEY in lib/ui-constants.ts).
      await page.send("Runtime.evaluate", { expression: `localStorage.setItem("vivit.ui.v1", JSON.stringify({ calendarView: "week" }))` });
    }
    if (chat) {
      if (!seed && !week) {
        await page.send("Page.navigate", { url: `${base}/setup` });
        await sleep(1500);
      }
      await page.send("Runtime.evaluate", { expression: demoChatScript() });
    }
    await page.send("Page.navigate", { url: new URL(pagePath, base).href });
    await sleep(4000); // fonts, hydration, first data
    if (click) {
      await page.send("Runtime.evaluate", { expression: `document.querySelector(${JSON.stringify(click)})?.click()` });
      await sleep(1500);
    }
    if (scrollTo) {
      await page.send("Runtime.evaluate", { expression: `document.querySelector(${JSON.stringify(scrollTo)})?.scrollIntoView({ block: "start" })` });
      await sleep(800);
    }
    if (chat && shot.width < 1280) {
      // Docked from 1280 px; narrower screens open it as a drawer from the tab bar or the ribbon.
      await page.send("Runtime.evaluate", {
        expression: `(() => {
          const shown = (el) => el && el.offsetParent !== null;
          const tab = document.querySelector('nav[aria-label="Main"] button[aria-label="Assistant"]');
          const toggle = document.querySelector('button[aria-label="Toggle assistant"]');
          (shown(tab) ? tab : shown(toggle) ? toggle : null)?.click();
        })()`,
      });
      await sleep(1200);
    }

    const measured = await page.send("Runtime.evaluate", {
      expression: `JSON.stringify({ touch: matchMedia("(pointer: coarse)").matches, ribbon: document.querySelector("nav[aria-label=Hubs]")?.getBoundingClientRect().width, tabs: document.querySelector("[role=tablist]")?.parentElement.getBoundingClientRect().height, overflow: document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll(".scroll-y")].some((e) => e.scrollWidth > e.clientWidth + 1) })`,
      returnByValue: true,
    });
    console.log(shot.name, measured.result.value);

    const { data } = await page.send("Page.captureScreenshot", { format: "png" });
    const file = path.join(outDir, `${prefix}-${shot.name}.png`);
    await writeFile(file, Buffer.from(data, "base64"));
    console.log("wrote", file);

    page.close();
    await fetch(`${endpoint}/json/close/${target.id}`).catch(() => {});
  }

  // One image with all three, scaled to a common height.
  if (!only || ["desktop", "tablet", "phone"].every((n) => only.includes(n))) await overviewImage();
} finally {
  child.kill();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}

async function overviewImage() {
  const height = 900;
  const gap = 48;
  const pieces = [];
  for (const name of ["desktop", "tablet", "phone"]) {
    const buffer = await sharp(path.join(outDir, `${prefix}-${name}.png`)).resize({ height }).png().toBuffer();
    pieces.push({ buffer, width: (await sharp(buffer).metadata()).width });
  }
  const width = pieces.reduce((sum, piece) => sum + piece.width, 0) + gap * (pieces.length + 1);
  let left = gap;
  const layers = pieces.map((piece) => {
    const layer = { input: piece.buffer, left, top: gap };
    left += piece.width + gap;
    return layer;
  });
  const overview = path.join(outDir, `${prefix}-overview.png`);
  await sharp({ create: { width, height: height + gap * 2, channels: 4, background: "#1a1a1a" } })
    .composite(layers)
    .png()
    .toFile(overview);
  console.log("wrote", overview);
}
