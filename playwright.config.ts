import { defineConfig, devices } from "@playwright/test";

// Browser tests for the student's flows. They drive the Edge or Chrome already
// on the machine (no browser download), at phone size and at laptop size.
// Each test starts on a fresh device: an empty browser database.
//
//   npx playwright test                 builds the app and runs it on port 3231
//   BASE_URL=https://vivit-dashboard.vercel.app npx playwright test
//
// They run against a production build, as students get it: no development
// overlay over the controls, and nothing cached from an earlier dev session.

const port = 3231;
const baseURL = process.env.BASE_URL ?? `http://localhost:${port}`;
const channel = process.env.PW_CHANNEL ?? "msedge";

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], channel } },
    { name: "laptop", use: { ...devices["Desktop Edge"], channel, viewport: { width: 1440, height: 900 } } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: `npm run build && npx next start --port ${port}`, url: baseURL, reuseExistingServer: false, timeout: 240_000 },
});
