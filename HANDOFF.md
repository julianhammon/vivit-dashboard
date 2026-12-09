# Handoff: VIVIT Dashboard

**Written 2026-11-19**, when day-to-day work on this project moved from Julian's PC to Claude in the cloud. Start here, then read [AGENTS.md](AGENTS.md), [docs/plan.md](docs/plan.md) and the last entry of [docs/devlog.md](docs/devlog.md).

## At a glance

| | |
|---|---|
| **What** | A student life dashboard for Centennial Academy, built as a school project in visible, recorded steps. Phone-first, installs to the Home Screen, works offline. |
| **Repository** | `julianhammon/vivit-dashboard` (public since 2026-12-08), default branch `main` |
| **Live** | https://vivit-dashboard.vercel.app (unlisted, and kept out of search engines) |
| **Version** | `v0.8.2`, released 2026-12-08: Milestone 8 (Campus XP), an assistant that reads everything on the device and can propose any change, and the AI open to everyone with no code to type. Milestones 0 to 8 are done. |
| **Blocked on** | The school's sign-off, for Milestones 9 to 11. Nothing else is open or half-done. |
| **Scheduled jobs** | None |
| **Owner** | Julian Hammon (GitHub `julianhammon`). Change things only as he directs. |

## What the project is

The brief: view homework, add and complete assignments, see what needs attention, a calendar and date picker, one consistent interface, and AI study help throughout. It is gold, black and white to match the lettering on the school seal, and Obsidian is the reference for how it feels. It is built in visible steps because it is a school project and the progression has to be on record. The README has the brief and the five hubs (Life Hub, Study Arena, Level Up, Campus XP, Campus Social).

| Milestone | What it added | Release |
|---|---|---|
| 1 Foundation | The app shell (ribbon, sidebars, tabs, status bar, command palette), a phone layout with a bottom tab bar, design tokens from the seal, installable and opens offline | `v0.1.0` |
| 2 Homework | Courses and assignments saved in the browser, quick add with typed dates, first-run setup, the "needs attention" rules | `v0.2.0` |
| 3 Calendar | Month and week views, add from a day, drag to reschedule, test countdowns | `v0.3.0` |
| 4 Today | The Today dashboard, habits with streaks, goals | `v0.4.0` |
| 5 Assistant | An AI assistant behind an access code: plans the evening, breaks work into steps, adds homework from a sentence, makes flashcards from notes. Every change waits for Confirm, with Undo after. | `v0.5.0` |
| 6 Study Arena | Spaced-repetition flashcards (FSRS), a focus timer, mastery per test, tests at risk, quiz scores | `v0.6.0` |
| 7 Level Up | Sleep, workouts, habit history, savings and project goals, with private charts | `v0.7.0` |
| 8 Campus XP | XP, levels, 20 badges and 3 weekly challenges, worked out from the student's own records, never from grades | `v0.8.0` |

How it works, in short:

- **No accounts and no server database.** Everything a student enters lives in their own browser, in an IndexedDB database called `vivit` (Dexie, schema version 5).
- **The server runs only two AI routes:** `/api/assistant` (the chat, streamed) and `/api/study/cards` (flashcards from notes). The server keeps nothing but usage counts.
- **The assistant knows everything and can do anything** (since v0.8.1, at Julian's request):
  - Each question carries a snapshot of the whole device, built in `lib/assistant/snapshot.ts`.
  - Read tools (`read-tools.ts`) return only the area a question needs.
  - Change tools (`change-tools.ts`) only propose. Every change is a card the student confirms; Confirm runs all of it or none (`records.ts`), and Undo puts it back.
  - Fields added to the snapshot are optional on the server (`protocol.ts`), so a phone on an older version keeps working.
- **Model:** `claude-opus-5-5` at effort low, with the server-side fallback beta (`lib/ai/pricing.ts` and the two routes).
- **Campus Social** (`/social`) is a "coming soon" page for Milestone 10.

**Not to be confused with** `julianhammon/vivit-personal` ("Matrix Core", Julian's own phone app at julianhammon.vercel.app, with Supabase accounts). It split off from this project on 2026-11-10, and several screens here were ported from it, but it is a separate project. When Julian says "the vivit version" or "the school dashboard", he means this repository.

## Deployment

| | |
|---|---|
| **Host** | Vercel, team `apotho` (Pro plan), project `vivit-dashboard` |
| **Address** | https://vivit-dashboard.vercel.app, the only domain |
| **How it deploys** | Vercel's GitHub integration. A push or merge to `main` deploys to production. Every other pushed branch gets a preview deployment. There is no deploy script and no `vercel.json`. |
| **Build** | The Next.js preset, Node 24.x, default commands (`npm install`, `next build`) |
| **Protection** | Vercel Authentication covers previews and per-deployment URLs ("all except custom domains"). The production address is public but unlisted: `robots: { index: false }` in `app/layout.tsx`. |
| **Last production deploy** | `ed2754c` on `main`, ready, 2026-11-19 |

- **Rolling back:** promote an earlier deployment in the Vercel dashboard, or revert on `main`.
- **Commit as Julian:** `Julian Hammon <166966702+julianhammon@users.noreply.github.com>`. On his PC this is set in the repo's local git config; there is no global identity. On this Pro team, Vercel only deploys commits whose author is a team member. That blocked bot commits on the sibling project until they were authored as Julian.
- **The service worker** (`public/sw.js`) is served with `no-cache`. Its `RELEASE` constant names the offline page cache, so bump it every milestone, or installed phones keep showing old pages.

## Services and accounts

Names only. Never print, paste or commit a value. Every `.env*` file is git-ignored. The repository is public, so anything committed is published: before it went public, every file and the whole history were checked for keys, codes and private email addresses, and none were found.

| Service | Which | What for | Settings it needs |
|---|---|---|---|
| GitHub | `julianhammon/vivit-dashboard`, public since 2026-12-08 | Code, pull requests, tags and releases | None |
| Vercel | Team `apotho`, project `vivit-dashboard` | Hosting and deploys | The variables below, set for each environment |
| Anthropic API | The project's own key | The assistant, and flashcards from notes | `ANTHROPIC_API_KEY` (production and preview; marked sensitive, so it can't be read back) |
| Upstash Redis, through the Vercel Marketplace | Store `vivit-dashboard-usage` on the `apotho` team | AI usage counts only, never anything a student writes | `KV_REST_API_URL` and `KV_REST_API_TOKEN` (used). The integration also adds `KV_REST_API_READ_ONLY_TOKEN`, `KV_URL` and `REDIS_URL`, which are unused. |
| Access codes | One is built into the app for everyone; Julian can also hand out his own | Every AI request carries one | `ASSISTANT_CODES` (comma-separated) and `ASSISTANT_MONTHLY_CAP_USD`. Optional: `ASSISTANT_DAILY_LIMIT`, `ASSISTANT_ADDRESS_LIMIT`, and `ASSISTANT_OPEN` (`off` stops accepting the built-in code). |

**The AI's limits** (`lib/server/usage.ts`):

- **Access code:** since v0.8.2 every device has one built in (`OPEN_CODE` in `lib/assistant/open-code.ts`), so the AI works for anyone with nothing to type. That was Julian's decision on 2026-12-08. `ASSISTANT_OPEN=off` on Vercel goes back to handed-out codes without a new release.
- **Daily limits:**
  - 40 requests per device
  - 150 requests per network address
  - 20 wrong codes per address
- **Monthly cap:** $10.
- **Redis keys:**

  | Key | Kept for |
  |---|---|
  | `ai:spend:YYYY-MM` (micro-dollars) | 45 days |
  | `ai:device:<id>:<day>` | 2 days |
  | `ai:address:<hash>:<day>` | 2 days |
  | `ai:wrong:<hash>:<day>` | 2 days |

- **Addresses:** stored only as a hash.
- **Without Redis:** if the Redis settings are missing in production, the assistant says it is not set up.

**Running it locally:** `vercel env pull .env.development.local` brings everything except `ANTHROPIC_API_KEY`. That key is write-only on Vercel and has to be added by hand. Without these settings, everything except the AI works. The two scripts that call the real AI read `VIVIT_ACCESS_CODE`, which is one of the access codes. No test needs any of these settings.

## Scheduled jobs and automations

**None.** All of these were checked on 2026-11-19:

- No Vercel cron jobs.
- No GitHub Actions workflows.
- No Claude routines or Windows scheduled tasks for this project.

The only automation is Vercel's Git integration deploying pushes. The Redis counters expire on their own, so there is nothing to clean up.

Julian's rule: no polling routines or scheduled sessions on his PC. Anything scheduled runs on a server, and only when he asks for it.

## Current state, 2026-12-08

- **Git:**
  - `main` holds the v0.8.2 release (`f03b8ff`, pull request #20) and its devlog, clean, with nothing unpushed.
  - Tags `v0.1.0` to `v0.8.2` each have a GitHub release.
  - No open pull requests or issues.
- **Version:** 0.8.2 in `package.json`, `lib/app.ts` (`APP_VERSION`) and `public/sw.js` (`RELEASE`). `APP_MILESTONE` is still "Milestone 8, Campus XP".
- **Checks at v0.8.2:**

  | Check | Result |
  |---|---|
  | Type check and lint | Pass |
  | Unit tests | 194 pass, in 23 files |
  | Browser tests on the live site, phone and laptop size | 106 pass. 2 are skipped by design: the palette's keyboard shortcut, on a phone. |
  | Install and offline check | 9 of 9 pass; 11 views saved for offline use |
  | A real question to the live assistant | Answered with only the built-in code, no handed-out one |

- **Branches:** each milestone's branches stay on GitHub as part of the record. Don't delete them.
- **A design doc for the next app (2026-12-08):**
  - The class is going to build one app from the five students' dashboards, and each student writes a design doc first. Julian's is [docs/design-doc.md](docs/design-doc.md), draft 1.
  - It is a proposal for that new app: what to keep from VIVIT, what to add from the others, what to change, and what AI would cost.
  - It changes nothing in this plan, and nothing in it is scheduled here. Change it only as Julian directs.

## Open decisions

None of these are Claude's to make. The school's answers come through Julian. They are kept in section 6 of [docs/plan.md](docs/plan.md); update them there.

| Question | Whose call | What it blocks |
|---|---|---|
| Has the school signed off on accounts? Julian was asked on 2026-11-19 and has not answered yet. Don't start Milestone 9 without a yes. | The school, through Julian | Milestone 9 |
| Will the school sign off on rankings, a social space and school data? | The school | Milestones 10 and 11 |
| Which system does the school run, and who approves access to it? | The school | Milestone 11 |
| Are any users under 13? | The school | Consent for the assistant and for accounts |
| Who pays for AI beyond the project team? | Julian and the school | A wider release |
| May the project use the seal, and the torch on its own? Julian made the repository public on 2026-12-08, and the seal is in it, so this still needs the school's answer. The site stays unlisted. | The school | Listing the site |
| What does the assessment need as evidence, and by when? | The school | Nothing yet |

## Next steps

1. **Wait for Julian's answer** on the school's sign-off. Nothing is scheduled and nothing is half-done.
2. **If the school signs off: Milestone 9, Accounts and sync** (`v0.9.0`). That means sign-in, a server database, and moving each device's records across. The data layer was built for this:
   - Views never touch storage directly. Everything goes through `lib/data/`.
   - Every record already carries `source`, `external_id`, `read_only`, `created_at`, `updated_at` and `deleted_at`.
3. **Then Milestones 10 and 11:**
   - Milestone 10: opt-in shared rankings and Campus Social, with reporting and moderation from day one.
   - Milestone 11: the school's system over MCP, and VIVIT's own MCP server (`v1.0.0`).
4. **Anything else** only as Julian directs.

## How work is done here

The progression is assessed, so the record matters as much as the code.

- **Each milestone:**
  - One branch and one pull request, with screenshots and test output in the description.
  - Then a tag (`vX.Y.0`) and a GitHub release.
  - A devlog entry in `docs/devlog.md` for every working session.
  - Changes of scope as commits to `docs/plan.md`.
  - The README's status line updated.
- **Each release bumps:**
  - `version` in `package.json`
  - `APP_VERSION` and `APP_MILESTONE` in `lib/app.ts`
  - `RELEASE` in `public/sw.js`
- **Commits and pull requests** carry the Claude Code attribution lines, as the earlier ones do.
- **Design:**
  - Gold `#E9B400`, black and white only, never red. Gold means "act here", and colour is never the only signal.
  - EB Garamond for display, Inter for the interface, Lucide icons, a 4 px grid.
  - Phone first. Check phone, phone sideways, tablet and laptop; nothing may be wider than the screen.
  - Touch sizes come from `pointer: coarse`. Text inputs are 16 px so iOS never zooms.
- **Data:**
  - New rows are made with `newRecord()` in `lib/data/db.ts`.
  - Removing or un-ticking something is a soft delete (`deleted_at`).
  - Rules live in `lib/domain/` as plain TypeScript, with unit tests.
  - XP is never stored. `lib/domain/xp.ts` works it out from the records.
- **AI:**
  - The assistant's write tools only propose. Nothing changes until the student taps Confirm, and Undo follows.
  - A new kind of change needs three pieces:
    - an op in `Op` in `lib/assistant/protocol.ts`
    - the tool that proposes it, in `lib/assistant/change-tools.ts`
    - what the device does on Confirm, in `lib/assistant/records.ts`, following the screen's own rules
  - When the app gains a new kind of record, add it to the snapshot and to a read tool too, or the assistant cannot see it.
  - Keep `zod` out of the client bundle.
- **Next.js 16** is not the Next.js you may know. Read the guide in `node_modules/next/dist/docs/` before writing Next code (see `AGENTS.md`).
- **Words:** the docs and screens use plain, everyday words. Follow the README and the devlog.

## Running and testing

Run `npm install`, then the commands in the README's table. Notes for a Linux machine:

- **Browser tests** drive an installed browser, chosen by `PW_CHANNEL` (default `msedge`).
  - In the cloud: `npx playwright install --with-deps chromium`, then `PW_CHANNEL=chromium npx playwright test`.
  - The tests build the app and serve it on port 3231 themselves.
  - `BASE_URL=https://vivit-dashboard.vercel.app` runs them against the live site instead.
  - They never call the real AI; its answers are stood in for.
- **`scripts/screenshots.mjs` and `scripts/check-pwa.mjs`** look for Edge or Chrome at Windows paths. Set `BROWSER_PATH` to a Chromium binary.
- **After each merge to `main`,** run both of these against the live site:
  - `BASE_URL=https://vivit-dashboard.vercel.app npx playwright test`
  - `node scripts/check-pwa.mjs https://vivit-dashboard.vercel.app`
- **These call the real AI and cost money:** `scripts/try-assistant.mjs` and `scripts/check-cards.mjs`. Both need `VIVIT_ACCESS_CODE`.
  - A follow-up question costs about 2 cents; the first in an hour, about 4.
  - A set of cards costs about 2 cents.

## Gotchas learned the hard way

- **Next keeps a visited page alive in the background.**
  - In browser tests, the old page's elements are still in the document after a client-side navigation. Use `:visible`.
  - Redirect gates must read the database again before redirecting.
- **Navigating straight after a save can cut off the IndexedDB write.** Wait for the saved item to show first.
- **Playwright's `page.route` misses requests once the service worker controls the page.** Tests that stand in for the AI use `test.use({ serviceWorkers: "block" })`.
- **A `<table class="sr-only">` ignores the 1 px clip.** It widened the phone page by 21 px. Wrap it in a `div.sr-only`.
- **React's lint rules forbid two things here:**
  - assigning module variables while rendering
  - calling setState straight inside an effect

  Use a small store with `useSyncExternalStore` instead, as `lib/xp/use-xp.ts` and `components/xp/xp-news.tsx` do.
- **With little free memory, setup steps flake.** The default number of Playwright workers caused it. Use `--workers=2`.
- **If the dev server shows stale pages:** stop it, delete `.next`, and start it again.
- **Test history:**
  - Seed it with the `seed()` helper in the specs.
  - `scripts/demo-data.mjs` (`demoSeedScript`) fills a device with months of a made-up student's records. It waits for database version 50 or later.
- **Workouts are ordered** by start time to the millisecond, then created time, then id. Same-second ties once lost records.

## Where things are

| Path | What |
|---|---|
| `app/(app)/` | The views: Today (`page.tsx`), homework, calendar, habits, study, level-up, workouts, xp, social, settings |
| `app/setup/` | First run: name and courses |
| `app/api/assistant/`, `app/api/study/cards/` | The two AI routes |
| `components/` | One folder per area. `shell/` is the app frame, `charts/` the hand-built SVG charts, `ui/` the shadcn (Base UI) parts. |
| `lib/domain/` | The rules, in plain TypeScript, with their unit tests |
| `lib/data/` | The Dexie database and the shared live queries |
| `lib/assistant/` | The assistant. `protocol.ts` is what a question carries and what a card holds. `snapshot.ts` builds the device's snapshot. The tools are in `read-tools.ts`, `change-tools.ts` and `tools.ts` (the list). `records.ts` and `proposals.ts` run a confirmed card and its Undo. `prompt.ts` holds the instructions. |
| `lib/server/usage.ts` | Access codes, daily limits and the monthly cap |
| `lib/ai/pricing.ts` | The model, and what it costs |
| `e2e/` | Browser tests, one file per area |
| `scripts/` | Screenshots, the install check, demo data, icons, and the two scripts that call the real AI |
| `docs/` | The plan, devlog, research, screenshots, brand files, design mockups, and the design doc for the next app |

## Working with Julian

- **He skims.** Lead with loud section headers, and end with a separate **WHAT NEEDS DONE** block of what he has to do.
- **Do now what can be done now,** rather than calling it "next". When he says to keep working, build everything that can be built, then stop once with a single list of what's needed from him.
- **Ask before anything public or permanent.** Never invent claims (guarantees, credentials, legal terms) for any page.
- **Never print secrets,** and don't ask him to paste tokens into chat.
