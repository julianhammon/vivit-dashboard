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

---

## 2026-11-17 · Milestone 2: homework

**Goal for the session:** make homework real. Add it, finish it, take it back and remove it; see what needs attention; keep it all on the device; and run Today on it instead of sample data.

### What was done

- **The rules**, ported from the personal version with their unit tests: what needs attention (Overdue, Today, Coming up, each with its reason in words), quick add ("chem lab due friday 5pm ~40m" read into a title, course, day, time and estimate), course codes, and date helpers.
- **Saved in the browser's own database** (Dexie over IndexedDB): a profile, courses and assignments, on the device and nowhere else.
- **Homework**: add from anywhere (the Add button, the phone's +, `Ctrl K`) by typing or with pickers; lists by due date or by course; finished work in its own section; Undo after finishing and after removing.
- **First-time setup on each device**: name, school and courses, then how to install it. Settings edits all three and says where the data lives.
- **Today and the shell on real homework**: the day's progress, what is due and overdue, the week's workload, the next test, the sidebar's counts, the month's dots, the status bar ("Saved on this device") and the assistant's suggested order. The sample data is gone.
- **Browser tests** with Playwright, driving the Edge already installed, against a production build, at phone and laptop sizes. Every test also fails on any error the page throws.
- **Offline**: the setup page is saved too, and the install check now proves that a new device opens setup with no connection, and that a device with homework on it opens Today and Homework with no connection.
- Pull request [#3](https://github.com/julianhammon/vivit-dashboard/pull/3), released as `v0.2.0`.

![Today on a laptop, a tablet and a phone](screenshots/m2-overview.png)

Screenshots: [Homework](screenshots/m2-homework-overview.png). Both show a made-up student's week from `scripts/demo-data.mjs`.

### Decisions, and why

| Decision | Why |
|---|---|
| Keep the personal version's hook shapes (`data`, `isPending`; `mutate` with `onSuccess` and `onError`) | Its screens port unchanged, and a server can stand behind the same hooks when accounts come. |
| Data only shows once the page has hydrated | The server has no browser database. If the browser's first draw used data the server never had, the two would disagree and React would throw the page away and draw it again. |
| The setup gate reads the database itself before sending anyone to setup | Next keeps recently visited pages alive in the background. One woken up after setup still held its old "not set up" reading and sent the student straight back. |
| Due dates are a calendar day and an optional time, not one UTC moment | "Due Friday" means Friday wherever the student is. |
| Each device sets itself up | With no accounts yet, a phone and a laptop each keep their own homework. Accounts and sync are Milestone 9, with the school's sign-off. |
| Browser tests run against a production build | That is what students get: no development overlay over the buttons, and nothing cached from an earlier development session. |

### What was learned

- The development server kept serving the page as it was before the views moved into a route group: its HTML still had Milestone 1's sample sidebar ("Homework 6"), which then disagreed with the browser. A fresh production build had none of it.
- On a phone, the development overlay's issues badge sat on top of the editor's Delete button and took the tap. Another reason to test the production build.
- Git Bash turns an argument like `/homework` into a Windows file path. Scripts that take a page path are run with `MSYS_NO_PATHCONV=1`.
- The browser tests found two real problems before any student could: the bounce back to setup, and the setup screen naming the personal version's web address. Both are fixed.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 36 passing; 23 new: the attention rules (12), quick add (7), course codes (3) and a date helper (1) |
| Production build | Passes; every page is static, setup included |
| Browser tests, local production build | 10 passing: setup, add by typing and reload, finish and undo and remove and undo, Today from real homework, nothing wider than the screen; each at phone and laptop size |
| Browser tests, against the live site | 10 passing |
| Installs and works offline, on the live site (`scripts/check-pwa.mjs`) | 9 checks pass: nothing stops installing; the manifest is complete; the service worker takes charge and saves all 10 views; with the connection cut, a new device opens setup, the database takes a student's week, and Today and Homework open with it |

### Next

Milestone 3, the calendar: month and week views with homework and tests on their days, add from a day, drag to reschedule, and test countdowns.

---

## 2026-11-17 · Milestone 3: the calendar

**Goal for the session:** see the work on a calendar, by month and by week; add something due on a chosen day; move work to another day by dragging; count down to tests. All of it as easy with a finger on a phone as with a mouse.

### What was done

- **Month view.** Homework and tests on their days. A laptop or tablet shows chips on each day; a phone shows dots under each day and the picked day's list below the month.
- **Week view.** Seven columns on a laptop, seven stacked days on a phone, each with the minutes of work planned on it.
- **Add from a day.** Pick a day and tap Add: what is typed is due that day.
- **Drag to reschedule**, with an undo. With a mouse, press and move; with a finger, press and hold for a moment first, so an ordinary swipe still scrolls.
- **Test countdowns**, nearest first.
- The view chosen is remembered on each device; the command palette opens either one.
- Pull request [#5](https://github.com/julianhammon/vivit-dashboard/pull/5), release v0.3.0.

![The month on a laptop, a tablet and a phone](screenshots/m3-overview.png)

The week: [overview](screenshots/m3-week-overview.png).

### Decisions, and why

| Decision | Why |
|---|---|
| Adapt the personal version's calendar | It was built from this plan's Milestone 3 and has been in daily use on a phone. Its screens needed only the school's colours and data hooks. |
| Overdue in solid gold, a passed test in grey | The plan allows three colours and shows urgency by weight and wording. The personal version used red; red is gone here. |
| A phone drags from the day's list, not the month | A phone's month is too small for chips, so it shows dots; the list under it holds the items to drag onto a day. |
| Press and hold before a finger drags | Otherwise every swipe that starts on an item would drag it instead of scrolling the page. |

### What was learned

- Git Bash turns an argument like `--path=/calendar` into a Windows file path, so the screenshot script opened a local file and recorded Edge's "File not found" page as the calendar. Setting `MSYS_NO_PATHCONV=1` keeps the argument as written.
- The development server served a stale page again after another session's production build in the same folder (see Milestone 2). Clearing `.next` and restarting fixed it; the live site never had it.
- A browser test that reloads straight after changing the view can beat the app's save, which waits a moment after each change. The test now waits for it.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 45 passing; 9 new for the calendar's rules |
| Browser tests, local production build | 20 passing at phone and laptop size, and 40 of 40 when run twice over. New: items on the right days with countdowns; pick a day and add; drag and undo with a mouse on a laptop and with a finger on a phone; the week view, remembered after a reload; nothing wider than the screen |
| Browser tests, against the live site | 20 passing |
| Installs and works offline, on the live site | 9 checks pass |
| Console | No errors on a fresh load of Calendar, Today and Homework |

### Next

Milestone 4, Today: the Life Hub dashboard, with habits and goals.

---

## 2026-11-17 · Milestone 4: Today, habits and goals

**Goal for the session:** finish Today, the Life Hub dashboard, with habits and goals. Habits are ticked off day by day with streaks that are fair, goals say whether they are on track, and a streak about to break shows up with the rest of what needs attention.

### What was done

- **Habits.** Due on chosen days (every day, weekdays, weekends, or any mix of days) and ticked off on the Habits and goals page or on Today. Each shows its streak, its strength and its last 14 days, any of which can be filled in.
- **Streaks.** Due days done in a row. Days a habit is not due are skipped, and today breaks a streak only once it is over; until then the habit says "streak at risk".
- **Goals.** A number kept up to date, or a list of steps to tick, with an optional deadline. Each is ahead, on track or behind, and a reached goal moves to Reached.
- **Today.** A Habits card and a Goals card. Needs attention gains the Life group from the plan: a habit due today with a streak of two days or more that breaks if today is missed.
- **Data model.** Four new tables (habits, the days each was done, goals, goal steps) with the same source and change fields as homework. The plan now lists them, with Milestone 4's done-means.
- The demo week has habits and goals too, so the screenshots look like a real student's week.
- Pull request [#7](https://github.com/julianhammon/vivit-dashboard/pull/7), release v0.4.0.

![Habits and goals on a laptop, a tablet and a phone](screenshots/m4-overview.png)

Today: [overview](screenshots/m4-today-overview.png).

### Decisions, and why

| Decision | Why |
|---|---|
| A strength score beside the streak | The research for Milestone 0 found that a strict streak punishes one missed day. Strength moves a step with every due day, so a miss dents it instead of wiping it out. |
| Streaks skip days a habit is not due; today counts only once it is over | A Monday, Wednesday, Friday habit should not break over the weekend, and a habit not done yet at breakfast is at risk, not lost. |
| Life lists streaks of two days or more | A one-day streak is not worth an alert. The Habits card still lists every habit due today. |
| Habits and goals carry the same source and change fields as homework | The plan said so, and nothing had been released, so it cost nothing now and saves a migration when accounts arrive. Taking a tick back or removing anything marks it deleted, so a sync can tell. |
| Number and steps goals only, for now | Body weight and lift goals follow weigh-ins and workouts, which arrive with Level Up (Milestone 7). |
| No XP yet | Campus XP is Milestone 8, so the personal version's XP messages were left out. |

### What was learned

- Reading the plan again before the pull request caught two things the port from the personal version had missed: the Life group in Needs attention, and the rule that every record carries the source and change fields.
- A browser test that leaves a page straight after saving can cut the database's write short. The tests now wait to see what was saved on screen before moving on, as a person would.
- Days before a habit was created cannot be ticked, so a test that needs a streak writes the history straight into the database, the way days of use would.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 64 passing; 19 new for habits and goals |
| Browser tests, local production build | 34 passing at phone and laptop size, and 68 of 68 when run twice over. New: a habit added, ticked and kept after a reload; a streak that counts, warns and grows; ticking a habit on Today; Life in Needs attention, ticked there and taken back; a number goal reached; a steps goal with a deadline and its pace; nothing wider than the screen. Each fails on any error the page throws |
| Browser tests, against the live site | 34 passing |
| Installs and works offline, on the live site | 9 checks pass |
| Console | No errors on a fresh load of Today, Habits and goals, Homework and Calendar, or when opening the habit and goal editors |

### Next

Milestone 5, the assistant: plan my evening, break an assignment into steps, quick add in plain language, and flashcards and quizzes from notes, with a confirmation before any change. It is the first milestone that needs a server and an AI key, so how the AI is paid for and kept from misuse on a site with no accounts is settled first.

---

## 2026-11-18 · Milestone 5: the AI assistant

**Goal for the session:** the AI assistant the plan describes: plan my evening, break an assignment into steps, quick add in plain words, flashcards and quizzes from notes, with a confirmation before any change. All of it on a public site with no accounts, without letting it run up a bill.

### What was done

- **Access and cost, decided by Julian first.** An access code typed once per device; 40 requests per device per day and 150 per network; a $10 monthly cap. The counts live in Upstash Redis, added through the Vercel Marketplace: counts only, with network addresses hashed. Model: Claude Opus 5.5 at low effort.
- **The assistant.** A server route gives Claude tools that read a snapshot of the student's work, sent from their browser with each question, and tools that propose changes. Replies stream in. Each proposal shows exactly what would change, with Confirm or Not now, and Undo after. It is labelled AI and says what is sent.
- **Ask from anywhere.** The panel's suggested questions; an assignment's editor (steps, an estimate, and flashcards or the quiz for a test); Plan my evening on Today; and the command palette, where any question can go to the assistant.
- **Study.** Flashcards from typed notes or a photo of a page, in a form checked against a schema, looked over before keeping. Decks with their cards. Multiple-choice quizzes built on the device. Tests coming up, each with Quiz me or Make flashcards.
- **The plan's flashcard quality check**, on five Wikipedia passages from the SQuAD dataset, before shipping.
- **Fixes.** No red anywhere (form errors and delete buttons still had Matrix Core's). The coming-soon pages describe the school's plan, not the personal app. The palette's search box has a label. With no connection, the assistant says so plainly.
- Pull request [#9](https://github.com/julianhammon/vivit-dashboard/pull/9), release v0.5.0.

![The assistant on a laptop, a tablet and a phone](screenshots/m5-assistant-overview.png)

Study: [overview](screenshots/m5-study-overview.png).

### Decisions, and why

| Decision | Why |
|---|---|
| An access code, daily limits and a monthly cap, counted on the server | The site is public, has no accounts, and every AI request is paid for by the project's key. Julian chose the cap and the model. |
| The browser sends a snapshot, and the tools read from it | The student's work lives only in their browser. Reading through tools means only what the model asks for reaches it, and their name and school never do. |
| The assistant proposes; the student confirms | The plan's rule, and the safe default for a student's own work. Each card says exactly what would change, and Undo follows. |
| Quizzes built on the device | Made from each card's own wrong answers, so a quiz costs nothing and works offline. |
| The instructions and tools cached for an hour as one shared start | The first measurements put a question at 4 to 5 cents, most of it writing the same instructions to the cache again. Marking them as a shared start cut a follow-up to about 2 cents. |
| No provider interface yet | Nothing uses a second model. It comes when something does. |
| The browser does not load the schema library | The server checks every proposal against the schema before sending it, so pages stay lighter on a phone. |
| The Study screens built in parallel by a helper agent in its own worktree | The shared pieces (data, UI state, the flashcard route) were committed first, so the two halves merged with no conflicts. |

### What was learned

- The automatic cache marker sits after each question's own date-and-time line, so every question paid to write the whole conversation to the cache again. A marker on the shared instructions fixed it.
- Anything the model writes before a tool call streams to the student. It once wrote a note to itself into the chat; the instructions now say so.
- Once the app's service worker controls a page, Playwright cannot always see its requests, so the tests that stand in for the AI block the service worker. The install check covers it.
- A session ended in the middle of a `git checkout`, leaving `.git/HEAD` and seven files as zero bytes. HEAD was rewritten by hand and the files restored from git. Everything had already been pushed.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 94 passing; 30 new |
| Browser tests, local production build | 59 passing at phone and laptop size, 1 skipped (the palette shortcut on a phone). The AI tests passed 75 of 75, three times over. |
| Browser tests, against the live site | 59 passing, 1 skipped |
| Installs and works offline, on the live site | 9 checks pass |
| The real AI, on the live site | A question answered with an evening plan. The flashcard check passes on all five passages. |
| AI spending while building and testing | $0.51 of the month's $10 |

### Next

Milestone 6, Study Arena: spaced repetition for flashcards (FSRS), a Pomodoro focus timer, and mastery progress for each test.

---

## 2026-11-18 · Milestone 6: Study Arena

**Goal for the session:** finish the Study Arena: spaced repetition for flashcards, a Pomodoro focus timer, and how well each test is known, so that flashcards made in Milestone 5 get studied at the right moments and a test that has not been studied for shows up before it is too late.

### What was done

- **Spaced repetition.** Each card keeps an FSRS memory (ts-fsrs). Review shows the question, the answer on a tap, then Again, Hard, Good or Easy, each saying when the card would come back. A missed card comes round again in the same sitting, and the last answer can be taken back. On a keyboard: Space, 1 to 4, Z.
- **What is due, and mastery.** Study, the deck panel and Today say how many cards are due. Each deck and each test coming up shows how well it is known: the average chance of recalling its cards now, a new card counting as zero.
- **Focus timer.** 15, 25 or 50 minutes, optionally for a homework item or a deck. It counts down on Study (with +5 min and Stop) and in a small pill on every page, worked out from when it started so a reload or a locked phone does not lose it. When time is up: a toast offering a 5-minute break, a soft chime, a buzz, and a system notification if allowed. An end the app slept through is not announced late; Study still offers the break. Today's and the week's focus minutes show on the card.
- **Tests at risk.** The plan's At risk group in Needs attention, for tests: a test or quiz in the next week under 60% known, or with nothing studied for it, moves from Coming up to At risk with the reason in gold.
- **Quiz scores** are kept and shown on each deck.
- **The assistant** sees what is due and how well each deck is known, and can offer a Review button.
- **Fixes.** Settings said nothing ever leaves the device, which stopped being true with the assistant; it now says what is sent to Claude. The version shown had stayed at 0.2.0 since Milestone 2. A card stored without its memory crashed Study; it now counts as new.
- Pull request [#11](https://github.com/julianhammon/vivit-dashboard/pull/11), release v0.6.0.

![Study with a focus session running, on a laptop, a tablet and a phone](screenshots/m6-focus-overview.png)

Today with a test at risk: [overview](screenshots/m6-today-overview.png). A review: [overview](screenshots/m6-review-overview.png).

### Decisions, and why

| Decision | Why |
|---|---|
| FSRS through ts-fsrs, the same as Matrix Core | The current open standard for spaced repetition, already proven in the personal app, so its rules and tests came across as they are. |
| Mastery is the average chance of recall now | It falls as cards are forgotten and rises as they are reviewed, so it means something on the day of the test, unlike a count of cards seen. |
| A test is at risk under 60% known, or with no studying at all | The plan asked for "too few study sessions"; with flashcards, how well they are known says that better than a count of sessions. The homework half of At risk waits for a setting for how much time a student has each day. |
| Focus time is worked out from when it started, never counted | It stays right through a reload, a locked phone or the app being closed. |
| The focus timer's rules from a helper agent; its screens built here | The helper wrote and tested the rules, then stopped when the session ended; the screens were quicker to build directly than to hand over again. |

### What was learned

- A new card answered Good comes back after a learning step of minutes, in the same sitting; only Easy puts it off for days. The browser test first expected the opposite.
- ts-fsrs throws on a card with no state, which took a whole page down. A bad record must degrade, not break: such a card now counts as new.
- Playwright's stand-in clock makes a 25-minute timer testable in seconds: runFor fires the app's timers as the minutes pass, and the time survives a reload.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 122 passing; 28 new |
| Browser tests, local production build | 77 passing at phone and laptop size, 1 skipped (the palette shortcut on a phone); the focus tests 20 of 20 twice over |
| Browser tests, against the live site | 77 passing, 1 skipped |
| Installs and works offline, on the live site | 9 checks pass |
| Console | No errors on Study with a session running |

### Next

Milestone 7, Level Up: workouts, sleep, habit history, savings and project goals, with charts only the student sees.

---

## 2026-11-18 · Milestone 7: Level Up

**Goal for the session:** Level Up as the plan describes it: workouts, sleep, habit history, savings and project goals, with charts only the student sees.

### What was done

- **Level Up.** A page of its own, worked out on the device from the student's own logs, and it says so: private to you, on this device. The week at a glance (sleep, workouts, habits done, money saved), then a chart for each.
- **Sleep.** Logged in a few taps: the night (named by the day it began), bedtime, wake-up and, if wanted, how it was. Counted across midnight, with mistyped times caught before saving. The chart shows the last 14 nights against a dashed 8-hour line, with a gap where a night was not logged.
- **Workouts.** Brought over from the personal app: routines, sets ticked off with last time's numbers beside them, a rest timer between sets, records (heaviest yet, best estimated max, most reps) and bests. Weights show in pounds, or kilograms from Settings. On Level Up, a chart of workouts each week for 8 weeks.
- **Habit history.** Every habit day by day for 26 weeks, all together (how many of the day's habits were done) or one at a time. Today stays open rather than counting as missed.
- **Savings and projects.** A goal can now be money saved (+$10, or any amount) or a lift, which follows the heaviest set in the workouts. Each change to a goal's value is kept, so a savings goal is charted over time against its target. Projects (goals in steps) show the next step.
- **Charts.** Drawn by hand in SVG: one gold series, thin bars with rounded tops, a faint grid, text in the text colours, a tooltip on every mark by pointer, tap or arrow keys, and a table of the same numbers for screen readers.
- **The palette** gains Log sleep, Start a workout, New workout routine and Add a savings goal.
- Pull request [#13](https://github.com/julianhammon/vivit-dashboard/pull/13), release v0.7.0.

![Level Up on a laptop, a tablet and a phone](screenshots/m7-level-up-overview.png)

Workouts: [overview](screenshots/m7-workouts-overview.png). Habit history and savings on a phone: [screenshot](screenshots/m7-history-phone.png).

### Decisions, and why

| Decision | Why |
|---|---|
| No body weight, calories or protein | The plan's Level Up is workouts, sleep, habit history, savings and projects. Weigh-ins and food logs are not in it, and are a sensitive thing to ask of students. Body weight stays in the goal rules from the personal app but is not offered. |
| Charts drawn by hand, with no chart library | Four small charts. A library would add weight on a phone for little, and hand-drawn SVG uses the app's own colours exactly. |
| A goal's history kept as entries, with the old value first | A chart needs each value over time, not just the latest. For a goal set before this version, its value at its last save is a true place to start. |
| Today left open in the habit history | A habit not done yet today is not a miss. The streaks already work this way. |
| A savings chart once there are two days of updates | With one day it would be a single dot; until then it shows the bar. |
| Weights kept in kilograms, shown in pounds unless Settings says otherwise | One unit for records and bests; the display follows the student. |
| The workout screens brought over, not rewritten | They were finished and tested in the personal app. The school's version keeps them in the browser database and leaves out XP until Milestone 8. |

### What was learned

- The browser tests found two workouts started in the same second could swap places: start times were cut to the second, and ties went by random ids, so the second workout's record was missed. Starts keep their milliseconds now, and ties go by when each workout was made.
- A table for screen readers pushed the phone layout 21px wide: a table ignores the 1px clipping that hides other elements. Wrapping it in a clipped box fixed it, and the screenshot script now reports any column wider than the screen.
- The desktop app's browser cropped its screenshots on this display, so the visual checks used the project's own screenshot script at exact phone and laptop sizes.
- The PC had under 1 GB of memory free, so builds ran slowly. The development server was stopped before each production build.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 149 passing; 27 new |
| Browser tests, local production build | 90 passing at phone and laptop size, 2 skipped (the palette shortcut on a phone); 13 new. The first full run caught the workouts started in the same second. |
| Browser tests, against the live site | 90 passing, 2 skipped |
| Installs and works offline, on the live site | 9 checks pass; 11 views saved for offline use, Workouts among them |
| Screenshots | Nothing wider than the screen at phone, phone sideways, tablet or laptop size |

### Next

Milestone 8, Campus XP, personal: XP, levels and badges worked out from the student's own activity, and weekly challenges. No grades involved.

---

## 2026-11-19 · Milestone 8: Campus XP

**Goal for the session:** Campus XP, personal, as the plan describes it: XP, levels and badges worked out from the student's own activity, and weekly challenges. No grades involved.

### What was done

- **Campus XP.** A page of its own: the level and the way to the next, XP this week and today, a day streak, this week's three challenges, XP each week for 8 weeks, XP by source, what was earned lately, every badge with the day it was earned, and how XP adds up. It says so: worked out on this device from your own work, and grades never count.
- **Points for effort.** Finishing homework (20, or 30 by its due day), flashcard and quiz answers (2 each, right or wrong), focus (1 a minute), habits (10), workouts (40), a night's sleep logged (5), goal steps (25) and goals reached (200). A badge or a finished challenge adds 50. Level 2 is at 100 XP, and each level after takes 100 XP more than the one before.
- **Weekly challenges.** Three each Monday, for homework, studying and the rest of life, picked from what the student did in the four weeks before and turning round from week to week. Each target is about their usual week. Someone just starting gets three anyone can do: focus for an hour, study on 3 days, log sleep on 3 nights.
- **Twenty badges**, from the first assignment to a month of studying in a row, each showing how far it has got.
- **News.** A badge, a challenge or a new level is announced the moment it happens, wherever the student is, at the top of the screen.
- **Elsewhere.** Today has a Campus XP card with the level and the challenges; the status bar shows the level and the streak; the assistant can read the level, this week's challenges and the badges, and is told that XP is for effort and never to compare.
- **Demo data** gains five weeks of finished homework, a Spanish deck studied most days, focus sessions and quizzes, so Campus XP has a history to show.
- Pull request [#15](https://github.com/julianhammon/vivit-dashboard/pull/15), release v0.8.0.

![Campus XP on a laptop, a tablet and a phone](screenshots/m8-xp-overview.png)

On a phone: [Today's card](screenshots/m8-today-phone.png), [the badges](screenshots/m8-badges-phone.png).

### Decisions, and why

| Decision | Why |
|---|---|
| XP worked out, never stored | The plan expected XP events to be saved. Worked out from the records instead, XP can never disagree with them: taking work back takes its XP away with nothing extra to undo, and accounts later only have to carry the records across. Each badge and challenge is still dated, by walking the days in order. |
| Effort, never results | Quiz answers count right or wrong, and nothing reads a grade or a score. Sleep logged earns XP; how long the student slept does not. |
| Challenges from the student's own last four weeks | One fixed target is too hard for some students and too easy for others. About their usual week keeps each one in reach, and turning them round keeps them fresh. They come only from earlier weeks, so they cannot shift mid-week. |
| Level badges counted in XP | "Level 3 of 5" read as 60% done when it was 350 of 1,000 XP. |
| News as a quiet line at the top, not a toast | Arriving next to "Done: …", a toast would have covered its Undo, and toasts stay up while a pointer rests on them. The line lets every tap through, waits for toasts to go, is dropped if the work is taken back first, and is never said twice on a device. |
| One read per table, shared | XP draws on almost every table, and the status bar, Today, the page and the news all show it at once. Each table is read once for all of them, and only when it changes. |

### What was learned

- React's lint rules reject a cache kept outside a component and set while drawing, and a state change made straight inside an effect. The shared XP report is kept by a plain function, and the news waiting to be shown by a small store outside React.
- Next keeps a visited page alive in the background, so after tapping Today's XP card, Today's list of challenges was still in the page behind Campus XP. The browser test looks only at what is on screen.
- The first full browser test run failed part-way with "network suspended" errors: the PC had begun to sleep. It was kept awake and the run repeated.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 176 passing; 27 new |
| Browser tests, local production build | 98 passing at phone and laptop size, 2 skipped (the palette shortcut on a phone); 8 new, and the assistant test now checks that a question carries the XP summary. The first full run was cut short by the PC starting to sleep, and the second had one slow setup step under load; with the PC kept awake and two workers, the third passed clean. |
| Browser tests, against the live site | 98 passing, 2 skipped |
| Installs and works offline, on the live site | 9 checks pass; 11 views saved for offline use, Campus XP among them |
| Screenshots | Nothing wider than the screen at phone, phone sideways, tablet or laptop size |

### Next

Milestones 1 to 8 are the personal dashboard in the plan, and they are done. Milestones 9 to 11 need the school: accounts and sync, then shared XP and Campus Social, then the school's own systems.

---

## 2026-11-20 · The assistant knows everything on the device

**Goal for the session:** Julian found the assistant saying it could not read some of his data: "it's supposed to know everything and be able to do anything." Give it every record on the device, and let it propose any change the app can make.

### What was found

Each question carried only a narrow snapshot of the work:

- open homework and two weeks of finished work
- today's habits and open goals
- how many cards each deck has
- a few XP numbers

It never saw sleep, workouts, focus sessions, quiz scores, the cards themselves, a habit's or a goal's history, or the student's name. Its instructions listed what it could see, so it was right to say it could not see the rest. It could propose five kinds of change: add, change and finish homework, save steps, and save a new deck.

### What was done

- **It knows everything.** Each question now carries the whole device:
  - the name and school, and the courses
  - every assignment, open and finished
  - habits and every day each was done in the last year
  - goals going and reached, with their steps and each change to their value
  - every deck with every card, and the reviews and quiz scores
  - focus sessions, including one running now
  - every night of sleep
  - every workout with its sets, plus routines and personal bests
  - Campus XP with every badge and challenge, and the day each was earned
- **Tools to read it.** There is a first look at everything, and one tool for each area:
  - homework, including finished work from any date back
  - habits, over any stretch of days
  - goals
  - decks, and the cards in a deck
  - study history, day by day
  - sleep
  - workouts
  - Campus XP

  A search covers all of it. Each tool returns only its own area, recent by default and any range when asked, so a question about sleep shows Claude the nights, not the homework.
- **It can do anything the app does**, still only by proposing:
  - homework marked not done or removed
  - courses added, renamed or removed
  - habits added, changed or removed, and ticked off or taken back for today or the 13 days before
  - goals added, changed, updated (money added to savings, a new count), marked reached or removed, and their steps added, ticked off or removed
  - cards added to a deck, edited or removed, and decks renamed, linked to a course or test, or removed
  - the focus timer started or stopped
  - a night's sleep logged, changed or removed
  - workouts logged with their sets, started from a routine or deleted, and routines saved or removed
  - the name, school and weight unit
- **One card, all or nothing.** A card lists each change in plain words, like "Log last night: 10:45 PM to 6:50 AM, 8h 5m, Good". Confirm makes every change together in one transaction. If anything on the card has gone in the meantime, nothing changes, and the card says what. Undo puts every change back.
- **The same rules as the screens:**
  - a habit is ticked once a day
  - each night has one sleep log
  - a goal's old value is kept before its new one, for the savings chart
  - one focus timer and one workout go at a time
  - weights are stored in kilograms and spoken of in the student's unit
- **It knows the app**, so it can say where things are and how to put VIVIT on a phone.
- **Plain about what goes to Claude.** Settings and the assistant panel say so: the question, and whatever the assistant looks up to answer it.
- Version 0.8.1. Pull request [#18](https://github.com/julianhammon/vivit-dashboard/pull/18), release v0.8.1.

![The assistant with a card for three changes, on a laptop, a tablet and a phone](screenshots/v081-assistant-overview.png)

### Decisions, and why

| Decision | Why |
|---|---|
| Send everything, let the tools pick | Nothing on the device is out of reach, but Claude reads only what a question needs, so most answers stay quick and cheap. |
| The name goes with the question now | It was left out on purpose until now. Julian asked for the assistant to know everything, and the name is the one the student chose to be called by. Settings says it is sent. |
| Every change still waits for Confirm | "Able to do anything" is about reach, not about acting alone. The plan's rule that the AI never changes data without the student's press stays, and so does Undo. |
| One kind of card for every other change | A separate card for each kind of change would have meant some twenty-five near copies of the same code. One card of plain lines carrying typed changes works the same way on screen, in what the assistant remembers of the chat, and for Undo. |
| All or nothing | A card that logs sleep and ticks a habit should not half happen because the habit was removed in the meantime. |
| A phone on yesterday's version still gets answers | Everything new in the snapshot is optional on the server, so an app that has not updated yet keeps working. |

### What was learned

- The fix had to be on both sides: sending the data, and telling the assistant what it now has. With only the data, it would still have said it could not see things.
- Undo works on a ticked habit that had been unticked before. A habit's tick is one row per habit per day, so taking a tick back and ticking again reuses the same row. The card keeps that row's old "removed" mark, and Undo puts it back.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 191 passing; 15 new: every read tool reaches its area, and every kind of change comes back as one card in plain words, or as the reason there is none |
| Browser tests, local production build | 104 passing at phone and laptop size, 2 skipped (the palette shortcut on a phone); 6 new: a question carries everything on the device, one card changes sleep, a habit, savings and the timer and Undo takes it all back, and a card that no longer fits changes nothing |
| The real assistant, through a local server | Asked about sleep and the bench press, it read both and answered with the right nights and sets. Asked to log a night, tick a habit, add $20 to savings and start a timer, it made one correct card for each. The first time it wrote "I need habit and goal ids." in the chat; after a line was added to its instructions, the second time it did not. |
| Browser tests, against the live site | 104 passing, 2 skipped |
| Installs and works offline, on the live site | 9 checks pass; 11 views saved for offline use |
| The real assistant, on the live site | Asked how the week's sleep went and to log last night, it read the three nights logged and offered a correct card for last night |
| Screenshots | Nothing wider than the screen at phone, phone sideways, tablet or laptop size |

### Next

Nothing new: Milestones 9 to 11 still wait for the school.

---

## 2026-12-08 · The AI for everyone

**Goal for the session:** Julian presented the project to the class today, and asked for all users to have an AI access code.

### What was done

- **No code to type.** Every device now starts with an access code built into the app, so the assistant and flashcards from notes work for anyone who opens it. Until now each device had to be given a code.
- **The cost guards did not change**, and are all on the server:
  - 40 requests a device a day
  - 150 requests a network a day
  - the $10 monthly cap, after which the AI pauses until the 1st
- **A switch to go back.** Setting `ASSISTANT_OPEN=off` on the server stops accepting the built-in code, and the app asks for a handed-out code again. Codes already typed in keep working either way.
- **A presentation of the project**, for the class: nine slides, driven from a presenter window that controls the screen. It is kept outside the repository.
- **The repository is public**, at Julian's request after the presentation. Every file and the whole history were checked first for keys, access codes and private email addresses: none were found.
- Version 0.8.2. Pull request [#20](https://github.com/julianhammon/vivit-dashboard/pull/20), release v0.8.2.

### Decisions, and why

| Decision | Why |
|---|---|
| The code is built in, not removed | The server still checks a code on every request. Going back to handed-out codes is one setting, with no new release. |
| The limits stay as they were | With the code public, the daily limits and the monthly cap are what protect the budget. $0.14 of the month's $10 had been used when it opened. |
| The site stays unlisted | Open AI does not change the question of the seal. The address is still kept out of search engines. |
| The repository goes public before the school has answered about the seal | Julian's decision, so the work can be shown. The plan had kept it private until the school said yes, so the question stays open in the plan, and the repository can be made private again in one step. |

### What was learned

- The count of wrong codes is kept for each network, and stops a network after 20 in a day. If the built-in code is ever switched off, every device's first request would carry it, and a classroom on one network would lock itself out in minutes. So a refusal of the built-in code is not counted as a wrong guess.

### Checked

| Check | Result |
|---|---|
| Type check, lint | Pass |
| Unit tests | 194 passing; 3 new, on what the server makes of the built-in code, switched on and off |
| Browser tests, local production build (assistant and study) | 33 passing, 1 skipped. The assistant answers with no code typed. With the built-in code switched off, the code screen comes up, keeps the question, and asks again after a wrong one. |
| Browser tests, against the live site | 106 passing, 2 skipped (the palette shortcut on a phone) |
| Installs and works offline, on the live site | 9 checks pass |
| The real assistant, on the live site | Asked what is due this week with only the built-in code, it answered |

### Next

Nothing new: Milestones 9 to 11 still wait for the school.

---

## 2026-12-08 · A design doc for the app the class builds next

**Goal for the session:** the five students are going to build one app from their five dashboards, and each writes a design doc first. Julian asked what the other dashboards have that VIVIT does not, chose what he wants, and asked for his design doc.

### What was done

- **Read three classmates' dashboards** from their public repositories: Ethan's Personal Dashboard, Bryan's Studyboard and Elias's Student Dashboard. Their design docs, roadmaps and screenshots, and enough code to see what is really built. Nothing was cloned or run.
- **Compared them with VIVIT.** All three have grades with a final-exam calculator, voice input and notifications on the phone. VIVIT has none of those. VIVIT is the only one with an assistant inside the app that is free for every student, and has the strongest study tools.
- **Julian chose what goes in:** grades and trends, voice, the camera, reminders, check-ins, timetables and attendance, a study planner, syllabus import, food, money from uploaded statements, Ethan's gym flow, a work section, the Life map, design choices, forgiving streaks, PDF reports for an advisor, the school's gradebook over MCP, the school calendar, and a helper that offers a teacher any assignment several students have added that the gradebook does not have.
- **Wrote [design-doc.md](design-doc.md):** what to keep, add and change, every feature with where the idea came from and whether VIVIT has it, the plan for AI and its cost, what leaves the phone, a build order, and what needs the school's yes.
- **Looked up the facts behind two of his questions:** whether a model on the phone can make AI free, and what a camera mode would cost.
- No code changed, so there is no release.

### Decisions, and why

| Decision | Why |
|---|---|
| The doc lives in this repository | The others keep theirs in their repositories, and this one is public, so the team can read it at a link. |
| Records stay on the device, with an optional school sign-in | It keeps what VIVIT and Studyboard do well, working offline with no account, and still allows the gradebook, boards and sync. |
| AI in five steps, cheapest first | Most of the new features need no AI at all. Claude Haiku 5.5 is 40 times cheaper than the model VIVIT uses now, but it has to pass our tests before any job moves to it. |
| Camera mode looks when asked | Watching all the time on the strong model would use a month's $10 in under an hour. One look costs a fraction of a cent on the cheap model. |
| Grades stay out of XP, and only improvement can be shared | Julian wants grade trends in Campus Social. Sharing the change, by choice, keeps the grade itself private. It still needs the school's yes. |
| The teacher decides in the missing-assignment helper | Nothing should reach the gradebook without a yes from the person who owns it. |

### What was learned

- **A photo's cost is simple:** its width divided by 28, times its height divided by 28, in tokens. Shrinking a photo on the phone first makes it about five times cheaper than sending it full size.
- **A phone cannot run the whole assistant yet.** Small single-job models do work on a phone: speech to text, naming a photo, reading printed text. Chrome's free built-in model is for laptops only.
- **A Shortcut cannot write into an installed web app on an iPhone,** because Safari and the Home Screen app keep separate storage. Talking to the app from anywhere needs a small inbox on the server.
- **Three helper agents sent to read the repositories all stalled.** Reading them directly through the GitHub API worked.

### Checked

| Check | Result |
|---|---|
| The three diagrams in the doc | Drawn in a real browser with no errors, then looked at. The third was redrawn twice until it read clearly. |
| AI prices and how photos are counted | Read from Anthropic's pricing and vision pages on 2026-12-08 |
| The cost table | One number is measured, the 2 cents a question in VIVIT. The rest are worked out from the prices and marked as estimates. |
| What VIVIT has and lacks | Checked against the code: there is no backup or export today |
| Not tested | Models on a real iPhone, and the cheap model on our two AI test scripts. The doc says so. |

### Next

Julian reads the draft and changes what he wants, and the team compares the five docs. Nothing is scheduled here.
