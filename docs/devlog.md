# Development log

One entry per working session, oldest first. Each entry records what was done, what was decided and why, and what was learned.

---

## 2026-11-10 · Milestone 0: research and plan

**Goal for the session:** understand the problem and the options before writing any code, and agree how the project will be built.

**How the session was run.** A planning session with Claude Code as an AI pair programmer. It ran the research passes and drafted these documents from the brief. Every repository and model figure was then re-checked against the GitHub and Hugging Face APIs, and items that could not be confirmed are listed as unverified in the research.

### What was done

- Wrote the brief down as requirements and constraints ([README](../README.md)).
- Studied Obsidian's interface from its own documentation: the workspace anatomy and the design tokens behind its themes.
- Surveyed GitHub for comparable open-source projects and for the component libraries the build needs.
- Surveyed Hugging Face for models, datasets and demos relevant to AI studying.
- Read the current MCP specification and looked for existing MCP servers for school systems.
- Read the public guidance on student privacy and on AI products used by minors.
- Analysed the school seal: sampled its exact colours, measured contrast, and compared its lettering with 18 typefaces.
- Drew a concept mockup of the app shell.
- Wrote the build plan with 11 milestones.

Results: [research.md](research.md), [plan.md](plan.md), [design/app-shell-mockup.png](design/app-shell-mockup.png), [design/font-match.png](design/font-match.png).

### Decisions, and why

| Decision | Why |
|---|---|
| Dark-first interface | Gold `#E9B400` on black measures 11.0 : 1. On white it measures 1.9 : 1 and cannot be used for text. |
| EB Garamond for display, Inter for interface text | EB Garamond was the closest open-licensed match to the seal lettering out of 18 faces tested. A serif is hard to read at 13 px in dense lists, so Inter carries those. |
| The torch alone as the small mark | The full seal is unreadable below about 64 px. |
| Three colours, no red | Urgency is shown by weight and wording, which keeps the palette to the brief and does not rely on colour alone. |
| Next.js, Tailwind, shadcn/ui | One codebase for interface and server routes. shadcn components are copied into the repo, so every one can be restyled to the seal. |
| Data in the browser first (Dexie) | A complete product with no accounts and no server, and no student data leaving the device before the school has approved anything. |
| "Needs attention" as fixed rules, not AI | Fast, works offline, explainable, testable. The assistant builds on the result. |
| Integration fields in the data model from the start | `source`, `externalId`, `readOnly`, `lastSyncedAt` cost nothing now and avoid a rewrite when the school's system is connected. |
| Claude through the official SDK, on the server | Best output for flashcards, quizzes and tutoring. The key stays off the client. |
| The personal dashboard before anything shared | Accounts, rankings and the social hub need a server and the school's approval. The dashboard does not. |

### What was learned

- There is no strong open-source student dashboard to copy. The best ideas are in small projects: a single "next up" action, a weekly load chart, Overdue / Today / Upcoming groups.
- Models built specifically for generating questions are from 2022 and 2023 and barely used. A general model does the job better. Hugging Face is still useful for test data and for private search that runs in the browser.
- MCP changed shape in July 2026 and is now stateless. Servers for school systems exist but none is official, and several depend on portal logins.
- shadcn/ui switched its default primitives to Base UI in July 2026 and now ships its own chat components.
- Habit trackers have moved from strict streaks to a strength score, because a strict streak punishes one missed day.

### Open questions

Listed in [plan.md, section 6](plan.md#6-risks-and-open-questions). The ones that need an answer from outside the project: which system the school runs, whether the school will approve shared features and school data, and what the assessment requires as evidence.

### Next

Milestone 1, foundation: scaffold the project, build the design tokens from the seal, and build the app shell to match the mockup.

---

## 2026-11-17 · Milestone 1: foundation, phone-first and installable

**Goal for the session:** start the build week. Make the dashboard work as well on a phone as on a laptop, make it something a phone can install from the website and open like an app, and ship the foundation.

**How the session was run.** With Claude Code, as before. Julian set the direction ("make sure the mobile version is optimized for mobile", then "go ahead on everything") and approved the plan to build.

### What was done

- **Plan 1.1** ([plan.md](plan.md)): phone-first and installable, a layout table for phone, tablet, laptop and desktop, and Milestone 1 widened to include the phone layout, installing and deploying. Committed on its own, before the code.
- **The app shell** in four shapes. A phone gets a header, a bottom tab bar (Today, Homework, the assistant in the middle, Calendar, More) and drawers for the sidebar and the assistant; a tablet the ribbon, tabs and status bar; a laptop docks the sidebar; a desktop docks the assistant, as in the mockup.
- **Design tokens from the seal**: gold `#E9B400`, the black and white scales, EB Garamond and Inter, the torch as the small mark.
- **Panels** that collapse and resize and are remembered per device; `Ctrl K` for the command palette.
- **Installable**: a web app manifest, icons from the torch, the iPhone's Home Screen settings, and a bar that says how to install (Share, then Add to Home Screen on an iPhone; one Install button where the browser offers it).
- **Offline**: a service worker that saves the views when it installs and keeps the app's built files, so the installed app opens with no connection.
- **Tuned for touch**: 16px text fields, finger-sized ribbon and tabs on touch screens, no text selection or link previews when holding controls, no double-tap wait, and on Android the page shrinks above the keyboard.
- **Deployed** at https://vivit-dashboard.vercel.app, kept out of search engines. Each pull request gets its own preview.
- Pull request [#1](https://github.com/julianhammon/vivit-dashboard/pull/1), with screenshots and the checks.

![Laptop, tablet and phone](screenshots/m1-overview.png)

Today still shows sample data; Milestone 2 replaces it with real homework.

### Decisions, and why

| Decision | Why |
|---|---|
| Build on the personal version's first milestone | Matrix Core, Julian's personal app, grew out of this plan, and its first milestone was this shell in VIVIT's own gold and black. Starting from it, with the iPhone fixes found since, saved a day. The commits here are new and dated today; the code's origin is recorded here and in the commit messages. |
| An installable web app, not an App Store app | It installs from the website, updates the moment a change is deployed, and needs no app review. It can still be wrapped for the stores later if the school wants. |
| Data stays in the browser (Dexie, from Milestone 2) | As planned: no accounts and no student data leaving the device before the school approves. It also suits an installed app, which then works fully offline. |
| No push reminders yet | A reminder needs a server that knows what is due, which is student data on a server. That waits for the school's sign-off, with accounts in Milestone 9. |
| A solid black status bar on the iPhone | With the translucent kind, current iOS sizes the app short and paints a strip at the bottom itself (WebKit bug 301994). With a solid bar, the app reaches the bottom edge. |
| Touch sizes follow the pointer, not the width | An iPad, or a phone turned sideways, is wide enough for the tablet shape but is still used with a finger. |
| An unlisted address, out of search engines | The seal belongs to the school, and whether it may be used publicly is still an open question in the plan. |

### What was learned

- A Vercel project made before its code exists has no framework set, so the first deploy served only the `public` folder and every page was "not found". Setting the project to Next.js fixed it.
- The command palette's search box set its own 14px text, which overrode the 16px rule, so tapping search would have zoomed an iPhone. Text fields now stay 16px on any touch screen, iPads included.
- Chrome reports why a site cannot be installed (`Page.getInstallabilityErrors`), which makes "can it be installed" something to check, not just hope.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 13 passing |
| Production build | Passes; every view is static |
| Nothing wider than the screen | 320, 393 and 852 px (phone, and sideways), 820 (tablet), 1440 (laptop) |
| Touch sizes, measured with touch on | Ribbon 56px and tabs 48px on touch screens; 48px and 40px with a mouse |
| Installs and opens offline, on the live site (`scripts/check-pwa.mjs`) | 7 checks pass: nothing stops installing, the manifest is complete, the service worker takes charge and saves all 9 views, and with the connection cut, Today and Homework open with the tab bar |

### Next

Milestone 2, homework: courses and assignments saved in the browser, quick add with typed dates and the date picker, lists by due date and by course, the "needs attention" rules with unit tests, and a browser test for add, complete and reload.
