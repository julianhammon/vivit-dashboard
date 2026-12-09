# VIVIT Dashboard

A student life dashboard for Centennial Academy: school, homework, fitness and personal goals in one place, with AI study help built in.

**Status:** Milestone 8, Campus XP (2026-11-19). XP, levels, twenty badges and three weekly challenges, worked out on the device from your own work and never from grades: finishing homework, flashcards, focus, habits, workouts, sleep logged and goals. Each badge carries the day you earned it, and the challenges come from your last four weeks. Also: Level Up, with sleep, workouts, habit history, savings and projects charted on the device; flashcards reviewed with spaced repetition and a focus timer; an AI assistant, labelled AI, that knows everything you have put in the app (homework, habits and their history, goals, every flashcard, focus, sleep, workouts) and can do anything the app does, from planning your evening and making flashcards to logging last night's sleep or a workout, with every change waiting for your Confirm; Today with habits, goals and XP; homework by month or week on the calendar. Your work is saved on the device, works with no connection, and installs to a phone's Home Screen.

**Live, for testing:** https://vivit-dashboard.vercel.app (unlisted and kept out of search engines while the school decides about the seal).

![Level Up on a laptop, a tablet and a phone](docs/screenshots/m7-level-up-overview.png)

## Put it on your phone

- **iPhone or iPad:** open the link in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open it in Chrome and tap **Install** in the bar under the header, or choose **Install app** from the browser menu.

It gets its own icon, opens full screen like any other app, and works with no connection. Updates arrive on their own. The first time it opens, it asks for a name and courses. Everything you add stays on that device: there are no accounts yet.

## The brief

What the first version has to do:

- View homework
- Add and complete assignments
- See what needs attention
- Calendar and date picker
- One consistent interface toolkit
- AI studying, with AI assistance available throughout

Constraints:

- A web application, built as a base to extend. This is the start, not the whole product.
- It will later connect to the school's own systems over MCP (Model Context Protocol).
- Gold, black and white minimalist interface that matches the lettering on the school seal.
- Obsidian is the reference for how the interface should feel.
- Built in visible steps. This is a school project and the progression has to be on record.

## The five hubs

The dashboard grows into five areas. The first version delivers the core of Life Hub. The rest follow in the order set out in the plan.

| Hub | What it is |
|---|---|
| **Life Hub** | Personal command centre: homework and tests, habits, goals, daily checklists, a daily progress score, customisable widgets. |
| **Study Arena** | AI flashcards and practice quizzes, shared study guides, Pomodoro focus sessions, test countdowns, mastery progress, study battles. |
| **Level Up** | Private growth tracker: workouts, sleep, habits, savings and personal projects, weekly challenges, progress charts. |
| **Campus XP** | XP for studying and finishing goals, levels and badges, weekly challenges between classes. Grades and sensitive data never appear in rankings. |
| **Campus Social** | The school's private space: polls, club and sports announcements, student events, interest groups. Reporting, moderation and privacy controls are part of it from day one. |

## Run it locally

```bash
npm install
npm run dev
```

The AI needs settings from Vercel: `vercel env pull .env.development.local` brings the access codes, the monthly cap and the Upstash settings, and `ANTHROPIC_API_KEY` is added there by hand. Without them, everything but the assistant and flashcards from notes works.

| Command | What it does |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` | Production build |
| `npm run typecheck` | Generate route types and type-check |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |
| `npx playwright test` | Browser tests at phone and laptop size, against a production build on port 3231 (`BASE_URL=<url>` to test a deployed site) |
| `npm run icons` | Regenerate the app icons from the torch |
| `node scripts/screenshots.mjs <url> <prefix> --seed [--path=/homework] [--click=<selector>] [--scroll=<selector>] [--chat] [--only=phone,desktop] [--out=<folder>]` | Screenshots at phone, phone sideways, tablet and laptop sizes, with a made-up student's week (in Git Bash, prefix with `MSYS_NO_PATHCONV=1`) |
| `node scripts/check-pwa.mjs <url>` | Checks that a production build installs and opens offline |
| `node scripts/check-cards.mjs <url>` | The flashcard quality check on five open passages (needs `VIVIT_ACCESS_CODE`; calls the real AI) |
| `node scripts/try-assistant.mjs <url> "<question>"` | Asks the real assistant one question and prints what streams back (needs `VIVIT_ACCESS_CODE`) |

## Documents

| File | What is in it |
|---|---|
| [HANDOFF.md](HANDOFF.md) | Start here when picking the project up: how it deploys, the services it uses, where it stands, the open decisions and what comes next. |
| [docs/research.md](docs/research.md) | What was studied (Obsidian, GitHub, Hugging Face, MCP, privacy, the seal) and what we take from each. |
| [docs/plan.md](docs/plan.md) | Design direction, architecture, data model, milestones and open questions. |
| [docs/devlog.md](docs/devlog.md) | Dated log of each working session: what was done, what was decided and why. |
| [docs/design-doc.md](docs/design-doc.md) | Julian's design for the app the class builds next from the five students' dashboards: what to keep, what to add and what to change. |
| [docs/design/](docs/design/) | Design artefacts: app shell mockup (HTML and PNG) and the typeface comparison sheet. |
| [docs/brand/](docs/brand/) | The seal in gold, black, white and green, plus the torch cropped from it. |
| [docs/screenshots/](docs/screenshots/) | Screenshots of each milestone. |

## How progress is recorded

- One milestone per branch and pull request, with screenshots and test output in the description.
- A tagged release at the end of every milestone (`v0.1.0`, `v0.2.0`, and so on).
- A devlog entry for every working session.
- Changes of scope are made as commits to `docs/plan.md`, so the history shows how the plan moved.
