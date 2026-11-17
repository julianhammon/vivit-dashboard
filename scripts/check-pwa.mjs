// Checks that the deployed app installs and opens with no connection, the way
// a phone would use it. It drives a headless Edge or Chrome over the DevTools
// protocol at phone size with touch on:
//
//   1. the browser finds nothing stopping it being installed;
//   2. the manifest gives the name, the start page and the icons;
//   3. the service worker takes charge of the page;
//   4. with the connection cut, a new device still opens first-time setup;
//   5. and once a student's week is in the browser's database (still with no
//      connection), Today and Homework open with it.
//
//   node scripts/check-pwa.mjs https://vivit-dashboard.vercel.app
//
// The service worker only runs in a production build, so point this at the
// live site or at `npm run build && npm start`.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { demoSeedScript } from "./demo-data.mjs";

const base = (process.argv[2] ?? "https://vivit-dashboard.vercel.app").replace(/\/$/, "");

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
const port = 9300 + (process.pid % 400);
const profile = path.join(os.tmpdir(), `vivit-pwa-${process.pid}`);
const endpoint = `http://127.0.0.1:${port}`;
let failures = 0;

// Never hang: a stuck step fails the whole check after two and a half minutes.
setTimeout(() => {
  console.error("  FAIL  the check did not finish within 150 seconds");
  child.kill();
  process.exit(1);
}, 150_000).unref();

function check(label, ok, detail) {
  console.log(`${ok ? "  pass" : "  FAIL"}  ${label}${detail !== undefined ? `  (${detail})` : ""}`);
  if (!ok) failures += 1;
}

const child = spawn(
  browser,
  [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "about:blank"],
  { stdio: "ignore" },
);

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

let page;
async function evaluate(expression) {
  const result = await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "evaluate failed");
  return result.result.value;
}

async function waitFor(expression, timeout = 15_000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expression)) return true;
    } catch {
      // Mid-navigation.
    }
    await sleep(200);
  }
  return false;
}

async function go(url) {
  await page.send("Page.navigate", { url });
  await sleep(400);
  await waitFor(`document.readyState === "complete"`);
}

try {
  for (let attempt = 0; attempt < 75; attempt += 1) {
    try {
      if ((await fetch(`${endpoint}/json/version`)).ok) break;
    } catch {
      // Not listening yet.
    }
    await sleep(200);
  }
  const target = await (await fetch(`${endpoint}/json/new?about:blank`, { method: "PUT" })).json();
  page = await connect(target.webSocketDebuggerUrl);
  await page.send("Page.enable");
  await page.send("Network.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });

  console.log(`Installing ${base}`);
  await go(`${base}/`);
  await waitFor(`!!document.querySelector("main h1")`);

  const { installabilityErrors } = await page.send("Page.getInstallabilityErrors");
  check("the browser finds nothing stopping it being installed", installabilityErrors.length === 0, installabilityErrors.map((e) => e.errorId).join(", ") || "none");

  const manifest = await evaluate(`fetch("/manifest.webmanifest").then((r) => r.json())`);
  check(
    "the manifest names it, starts it at Today and gives it icons",
    manifest.name === "VIVIT" && manifest.start_url === "/" && manifest.display === "standalone" && manifest.icons.some((i) => i.sizes === "512x512"),
    `${manifest.name}, ${manifest.display}, ${manifest.icons.length} icons`,
  );

  const controlled = await waitFor(`navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller)`, 5000);
  if (!controlled) {
    // The first visit installs the worker; it takes charge from the next load.
    await go(`${base}/`);
  }
  const workerOn = await waitFor(`!!navigator.serviceWorker.controller`, 15_000);
  check("the service worker takes charge of the page", workerOn);
  await waitFor(`caches.keys().then((keys) => keys.some((k) => k.startsWith("vivit-pages")))`, 15_000);
  const savedViews = await evaluate(`caches.keys().then((names) => names.find((n) => n.startsWith("vivit-pages"))).then((name) => caches.open(name)).then((c) => c.keys()).then((keys) => keys.length)`);
  check("the views are saved for offline use", savedViews >= 5, `${savedViews} saved`);

  console.log("With the connection cut");
  await page.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await go(`${base}/`);
  const offlineSetup = await waitFor(`/Setup/.test(document.title) && /call you/.test(document.querySelector("h1")?.textContent ?? "")`, 15_000);
  check("a new device opens first-time setup with no connection", offlineSetup, await evaluate("document.title"));

  // Still offline: a student's week goes into the browser's own database.
  const seeded = await evaluate(demoSeedScript());
  check("the browser's database takes a student's week with no connection", seeded === true);
  await go(`${base}/`);
  const offlineToday = await waitFor(`/Alex/.test(document.querySelector("main")?.innerText ?? "") && /Needs attention/.test(document.querySelector("main")?.innerText ?? "")`, 15_000);
  check("Today opens with no connection, with the week on it", offlineToday);
  await go(`${base}/homework`);
  const offlineHomework = await waitFor(`/Homework/.test(document.title) && /Lab report/.test(document.querySelector("main")?.innerText ?? "")`, 15_000);
  check("Homework opens with no connection, with the week on it", offlineHomework, await evaluate("document.title"));
  check("the phone tab bar is there offline", await evaluate(`!!document.querySelector('nav[aria-label="Main"]') || !!document.querySelector("nav")`));
  await page.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  console.log(failures === 0 ? "\nIt installs and works offline." : `\n${failures} check(s) FAILED.`);
} catch (error) {
  console.error(error);
  failures += 1;
} finally {
  page?.close();
  child.kill();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
  process.exit(failures === 0 ? 0 : 1);
}
