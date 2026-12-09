# Build plan

**Version 1.1, 2026-11-17. Status: approved to build by Julian on 2026-11-17.** 1.1 makes the dashboard phone-first and installable: it works as well on a phone as on a laptop, and it can be put on the Home Screen and opened like an app, with no connection.

This is how VIVIT Dashboard gets built: what the first version is, how it is designed, how it is put together, and the order of work. The evidence behind each choice is in [research.md](research.md).

**What comes after VIVIT (2026-12-08):** the class is going to build one app from the five students' dashboards. Julian's design for it is in [design-doc.md](design-doc.md). This plan stays the record of how VIVIT Dashboard itself was built.

## 1. Scope

**The first version is a working personal dashboard for one student, with data kept in the browser.** It covers every item in the brief:

| Requirement | Where it lands |
|---|---|
| View homework | Milestone 2 |
| Add and complete assignments | Milestone 2 |
| See what needs attention | Milestone 2 (rules), Milestone 4 (the Today dashboard) |
| Date picker | Milestone 2 |
| Calendar | Milestone 3 |
| Interface toolkit, gold / black / white, Obsidian-style | Milestone 1 |
| Works on a phone, and installs to the Home Screen as an app | Milestone 1 |
| AI studying and AI assistance throughout | Milestones 5 and 6 |
| Ready to integrate with the school over MCP | Built into the data model from Milestone 2, connected in Milestone 11 |

**Not in the first version:** accounts, anything shared between students, rankings, the social hub, and real school data. Each of those needs a server and the school's approval, so they come after the personal dashboard works.

## 2. Design direction

**Obsidian's structure, the seal's identity.**

![App shell concept](design/app-shell-mockup.png)

*Concept with sample data. Source: [design/app-shell-mockup.html](design/app-shell-mockup.html).*

### Layout

The same app reshapes itself to the screen. The mockup shows a laptop; on a phone it becomes a phone app.

| Screen | Shape |
|---|---|
| Phone, under 768 px | A header, the view, and a tab bar along the bottom: Today, Homework, the assistant in the middle, Calendar, and More. The sidebar and the assistant slide in as drawers. Controls are touch-sized and text inputs are 16 px, so iOS never zooms. |
| Tablet, 768 px and up | The ribbon, tabs and status bar appear. The sidebar and the assistant are still drawers. |
| Laptop, 1024 px and up | The sidebar docks on the left. |
| Desktop, 1280 px and up | The assistant docks on the right: the full layout in the mockup. |

| Region | Purpose |
|---|---|
| **Ribbon** (far left) | One icon per hub. Always visible. |
| **Left sidebar** | Navigation inside the current hub, the course list, and a month calendar that is also the date picker. Collapsible. |
| **Workspace** | Views open as tabs: Today, Homework, Calendar. |
| **Assistant** (right sidebar) | The AI assistant. It knows which view is open. Collapsible. |
| **Status bar** | Save state, streak, level, focus timer. |
| **Command palette** | `Ctrl+K` from anywhere: search, jump to a view, add an assignment, ask the assistant. |

### Tokens

| Token | Value | Use |
|---|---|---|
| Gold | `#E9B400` | Sampled from the seal. The only accent. |
| Black scale | `#060606`, `#0a0a0a`, `#0d0d0d`, `#101010`, `#181818` | Ribbon, workspace, sidebars, cards, hover. |
| Lines | `#1e1e1e`, `#2b2b2b` | Hairline dividers and borders. No shadows. |
| White scale | `#f3f3f3`, `#a9a9a9`, `#717171`, `#4b4b4b` | Text, secondary text, labels, disabled. |
| Display type | EB Garamond 500 to 600 | Wordmark, view titles, large numbers. Matches the seal lettering. |
| Interface type | Inter 400 to 600, 13 px base | Everything dense: lists, labels, controls. |
| Grid | 4 px | All spacing is a multiple of 4. |
| Radii | 4 px, 8 px | Controls, cards. |
| Icons | Lucide, 18 px, 1.7 stroke | The icon set Obsidian uses. |

### Rules

1. **Gold means "act here".** It marks the active view, the primary button, progress, and anything overdue. Nothing decorative is gold.
2. **Three colours only.** Urgency is shown by weight and wording (a solid gold "Overdue" label, white for today, grey for later), not by adding red. Colour is never the only signal.
3. **Dark first.** Gold on black measures 11.0 : 1. Gold on white measures 1.9 : 1 and cannot carry text.
4. **Keyboard first.** Every action is reachable from the command palette.
5. **The torch is the small mark.** The full seal is used only where it has room.

## 3. Architecture

```mermaid
flowchart TB
  subgraph Browser
    UI["App shell and views<br/>Next.js, React, shadcn/ui"]
    Domain["Domain logic, pure TypeScript<br/>models, attention rules, XP rules"]
    Repo["Repository interface"]
    Local[("Dexie / IndexedDB<br/>data on the device")]
    UI --> Domain --> Repo --> Local
  end
  subgraph Server["Next.js server routes"]
    AI["AI routes<br/>Anthropic SDK"]
    Sync["Sync and school adapters<br/>(later)"]
  end
  UI -- "assistant, flashcards, quizzes" --> AI
  AI --> Claude["Claude API"]
  Repo -. "later" .-> Sync
  Sync -. "later" .-> DB[("Postgres<br/>accounts, shared data")]
  Sync -. "later, over MCP" .-> School["School systems"]
```

### Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS 4, shadcn/ui, Lucide icons |
| Layout | A CSS grid with its own drag handles for the sidebars; dockview later for draggable tab groups |
| Installable app | A web app manifest, icons from the torch, and a service worker that keeps the app opening offline |
| Dates | react-day-picker (picker), chrono-node (typed dates), a calendar library chosen by trial in Milestone 3 |
| Data on the device | Dexie (IndexedDB) for records, Zustand for interface state |
| AI | Anthropic TypeScript SDK, called from server routes |
| Validation | Zod |
| Tests | Vitest for rules; Playwright for flows, driving the Edge or Chrome already installed, at phone and laptop sizes, against a production build |
| Hosting | Vercel |

Versions and reasons are in [research.md, section 4](research.md#4-github-components-and-stack).

### Four layers, kept apart

1. **Views.** Screens and components. They never talk to storage directly.
2. **Domain.** Plain TypeScript with no framework in it: the models, the "needs attention" rules, later the XP rules. This is the part with unit tests.
3. **Repository.** One interface for reading and writing records. Today it is backed by the browser's database. Later the same interface is backed by a server, and by adapters for the school's systems.
4. **AI.** Server routes that call Claude. The assistant's tools are the same domain functions the screens use.

This separation is what makes the project something to build on. Swapping local storage for a server, or adding a school data source, replaces layer 3 and leaves the rest alone.

### Data model, as built in Milestone 2

Records live in the browser's own database (IndexedDB, through Dexie), on the student's device and nowhere else. Field names are the ones a server database would use, so accounts can take the data over later without reshaping it.

```ts
type Course = {
  id: string;                  // uuid
  name: string;                // "Algebra II"
  code: string;                // "ALG"
  position: number;            // the order they were added in
} & Sourced & Stamped;

type Assignment = {
  id: string;
  course_id: string | null;
  title: string;
  notes: string | null;
  kind: "homework" | "test" | "quiz" | "project" | "reading" | "other";
  due_date: string | null;     // the student's own calendar day, "2026-11-20"
  due_time: string | null;     // "17:00:00", or none for "by the end of the day"
  estimate_min: number | null; // how long the student expects it to take
  status: "todo" | "doing" | "done";
  completed_at: string | null;
  url: string | null;          // link back to the source, when there is one
} & Sourced & Stamped;

// The one student on the device: their name, school and time zone, and when setup finished.
type Profile = { id: "me"; display_name: string | null; school: string | null; timezone: string | null; onboarded_at: string | null };

// Ready for school integration. Only "local" exists until then.
type Sourced = {
  source: "local" | (string & {});   // later: the school's system
  external_id: string | null;
  read_only: boolean;
};

// Ready for sync to a server.
type Stamped = {
  created_at: string;
  updated_at: string;
  deleted_at: string | null;   // soft delete, so a sync can tell "deleted" from "never existed"
};
```

A due date is a day on the student's calendar, not a moment in time: "due Friday" means Friday wherever the student is, so it is stored as a date and an optional time rather than one UTC instant.

Habits, goals, study sessions and flashcards are added in their own milestones using the same two mixins. XP is not stored at all (Milestone 8): it is worked out from these records, so it can never disagree with them. Milestone 4 added habits and goals:

```ts
type Habit = {
  id: string;
  name: string;                // "Read 20 minutes"
  days: number;                // the weekdays it is due, as bits: Sunday 1, Monday 2 ... Saturday 64
  position: number;
} & Sourced & Stamped;

type HabitCheck = {            // a habit done on a day; taking the tick back marks it deleted
  habit_id: string;
  checked_on: string;          // "2026-11-17"
} & Sourced & Stamped;

type Goal = {
  id: string;
  title: string;               // "Read 12 books this year"
  measure: "number" | "money" | "steps" | "lift" | "weight";  // money and lift arrived with Level Up; body weight is not offered (no weigh-ins in this plan)
  exercise: string | null;
  unit: string | null;         // "books"
  start_value: number | null;
  target_value: number | null;
  current_value: number | null;
  deadline: string | null;     // a calendar day
  note: string | null;
  achieved_at: string | null;
} & Sourced & Stamped;

type GoalStep = {
  id: string;
  goal_id: string;
  title: string;
  position: number;
  done_at: string | null;
} & Sourced & Stamped;
```

Milestone 5 added flashcard decks and their cards. Milestone 6 added each card's spaced-repetition memory, the reviews that move it, focus sessions and quiz scores.

```ts
type Deck = {
  id: string;
  title: string;               // "Cell respiration"
  course_id: string | null;
  assignment_id: string | null; // the test or quiz it is for
  position: number;
} & Sourced & Stamped;

type StudyCard = {
  id: string;
  deck_id: string;
  front: string;               // the question
  back: string;                // the answer
  distractors: string[];       // three wrong answers, for multiple-choice quizzes
  position: number;
} & MemoryState & Sourced & Stamped;

// FSRS's memory of a card (ts-fsrs field names): when it is due, and how well it is held.
type MemoryState = {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: 0 | 1 | 2 | 3;        // new, learning, review, relearning
  last_review: string | null;
};

type CardReview = {            // one answer, with the memory before it, so it can be taken back
  id: string;
  card_id: string;
  deck_id: string;
  rating: 1 | 2 | 3 | 4;       // Again, Hard, Good, Easy
  reviewed_at: string;
  before: MemoryState;
} & Sourced & Stamped;

type FocusSession = {          // time is worked out from started_at and minutes, never counted on the device
  id: string;
  kind: "focus" | "break";
  started_at: string;
  minutes: number;
  stopped_at: string | null;
  label: string | null;
  assignment_id: string | null;
  deck_id: string | null;
} & Sourced & Stamped;

type QuizAttempt = {
  id: string;
  deck_id: string;
  correct: number;
  total: number;
  taken_at: string;
} & Sourced & Stamped;

// Milestone 7, Level Up. Weights are kept in kilograms and shown in the student's unit (pounds unless Settings says kilograms).
type Routine = {               // a workout to start again and again, like "Push day"
  id: string;
  name: string;
  exercises: { exercise: string; sets: number; reps: number | null; weight_kg: number | null }[];
  position: number;
} & Sourced & Stamped;

type Workout = {               // going on while ended_at is empty; one at a time
  id: string;
  name: string | null;
  started_at: string;
  ended_at: string | null;
  notes: string | null;
  routine_id: string | null;
} & Sourced & Stamped;

type WorkoutSet = {
  id: string;
  workout_id: string;
  exercise: string;
  exercise_position: number;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  distance_m: number | null;
  done: boolean;
} & Sourced & Stamped;

type SleepLog = {              // one a night, named by the day the night began
  id: string;
  night: string;               // "2026-11-17"
  bed_at: string;              // "23:15"
  wake_at: string;             // "07:05"
  minutes: number;
  quality: number | null;      // 1 poor to 5 great
} & Sourced & Stamped;

type GoalEntry = {             // a goal's value each time it changed, for its chart
  id: string;
  goal_id: string;
  value: number;
  at: string;
} & Sourced & Stamped;
```

### "Needs attention"

The centre of the dashboard, and deliberately not an AI feature. It is a pure function, `rank(items, now)`, with fixed rules, so it is fast, works offline, can be explained and can be tested.

| Group | Rule |
|---|---|
| Overdue | Due before now and not done. Oldest first. |
| Today | Due today and not done. Earliest first. |
| At risk | A test or quiz in the next 7 days whose flashcards are under 60% known, or with nothing studied for it yet (Milestone 6). The homework half, an estimate that does not fit the days left, waits for a setting for how much time a student has each day. |
| Coming up | Due in the next 7 days. |
| Life | A habit due today and not done yet, with a streak of two days or more that breaks if today is missed. Longest streak first. (Milestone 4) |

Every item carries a reason in words ("Overdue 1 day", "40% known", "not studied yet"). The assistant builds on these results. It does not replace them.

### Campus XP

Points for the work put in, never for grades, worked out on the device from the records above (Milestone 8). Nothing about XP is stored: take back a finished assignment and its XP goes with it, so XP can never disagree with the work. It is all pure functions in `lib/domain/xp.ts`, with unit tests.

| Done | XP |
|---|---|
| Finish an assignment | 20, or 30 by its due day |
| Answer a flashcard, or a quiz question, right or wrong | 2 |
| Focus | 1 a minute |
| Tick off a habit | 10 |
| Finish a workout | 40 |
| Log a night's sleep | 5 |
| Finish a goal step | 25 |
| Reach a goal | 200 |
| Earn a badge, or finish a weekly challenge | 50 |

- **Levels.** Level 2 at 100 XP, and each level after takes 100 XP more than the one before: level 5 at 1,000, level 10 at 4,500.
- **Weekly challenges.** Three each Monday: one for homework, one for studying and one for the rest of life, each from what the student did in the four weeks before, turning round from week to week. A target is about their usual week (10% more, rounded), kept between a floor and a cap. Someone just starting gets three anyone can do: focus for an hour, study on 3 days, log sleep on 3 nights. Because they come only from earlier weeks, they stay the same all week.
- **Badges.** Twenty, for homework, studying, life and XP itself: the first assignment, 25 on time, 100 flashcards, 7 days of study in a row, a personal record, 7 nights of sleep logged in a row, a weekly challenge, all three in a week, level 5, and more. The days are walked in order, so each badge and challenge is dated the day it was reached.
- **Streak.** Days in a row earning XP for something done. Badges alone do not count.
- **News.** A badge, a challenge or a new level is announced the moment it happens, at the top of the screen. It waits for any toast with an Undo to go first, lets every tap through, and is dropped if the work is taken back before it shows. Each device remembers what it has announced (`localStorage`), so nothing is said twice.

### AI

**Where it appears**

- The assistant panel, aware of the open view.
- Actions on any item: break it into steps, estimate the time, make flashcards, quiz me.
- The command palette: type a question from anywhere.
- Quick add: "chem lab due friday 5pm" becomes an assignment.
- A suggested plan for the evening on the Today view.

**How it is wired**

- Server routes call Claude through the official Anthropic TypeScript SDK. The API key never reaches the browser.
- Responses stream.
- Flashcards and quizzes use structured output checked against a Zod schema, so the app always receives valid cards.
- The assistant acts through tools, which are our own domain functions. Read tools and write tools are separate. **Every write is shown to the student for confirmation first.**
- The student's work lives in their browser, so each question carries a snapshot of all of it. Changed 2026-11-20 at Julian's request ("it's supposed to know everything and be able to do anything"): until then it carried open homework, two weeks of finished work and a few numbers, and never the student's name, so the assistant had to say it could not see their sleep, workouts or history. Now it carries:
  - the name and school they gave, and their courses
  - every assignment, open and finished, with notes
  - habits, and every day each was done in the last year
  - goals going and reached, with their steps and each update to their value
  - every deck with every card, and the reviews and quiz scores
  - focus sessions, including one running now
  - every night of sleep logged
  - every workout with its sets, with routines and bests
  - Campus XP with every badge and challenge, and the day each was earned

  Read tools for each area (and a search across everything) answer from the snapshot, recent history by default and any range when asked, so only what the model asks for reaches it. A very full device's snapshot drops its oldest detail first to stay under the 4.5 MB a request may carry.
- The write tools change nothing: each sends the panel a proposal, and only the student's Confirm changes their data, with Undo after. Since 2026-11-20 the assistant can propose any change the screens can make:
  - homework: add, change, finish, mark not done, remove; save steps
  - courses
  - habits and their ticks (today and the 13 days before)
  - goals and their steps and values
  - new decks, and adding, editing or removing cards and decks
  - the focus timer
  - sleep
  - workouts and routines
  - name, school and weight unit

  Anything beyond homework and new decks is one card of plain-language lines carrying typed changes. On Confirm, the device makes all of them in one transaction or none of them, by the same rules as the screens: a habit ticked once a day, one sleep log a night, a goal's value kept for its chart, one timer and one workout going at a time. Each change keeps what it replaced, for Undo.
- Model, decided by Julian in Milestone 5: `claude-opus-5-5` at low effort ($4 in / $20 out per million tokens, checked 2026-11-17), with the API's automatic fallback to another model if a safety check declines by mistake. `claude-haiku-5-5` ($0.10 / $0.50) stays the option if volume makes cost the constraint.
- The instructions and the tool list are the same for every student, so they are cached for an hour as one shared start. Measured: about 2 cents for a follow-up question, about 4 for the first in an hour, and about 2 cents for a set of flashcards from a page of notes.
- The provider interface is not built yet: the two routes call Claude directly. It comes when a second model is actually needed.

**Access and cost**

The site is public, has no accounts, and every AI request is paid for by the project's Anthropic key. So, decided by Julian in Milestone 5:

- **Access code.** Every AI request carries a code. Since 2026-12-08, at Julian's request, every device has one built into the app, so the AI works for anyone who opens it, with nothing to type. Setting `ASSISTANT_OPEN=off` on the server stops accepting it and goes back to codes that are handed out, which live in `ASSISTANT_CODES` (comma-separated, so a code can be replaced without breaking the others).
- **Limits.** 40 AI requests per device per day (`ASSISTANT_DAILY_LIMIT`), 150 per network address per day, and 20 wrong codes per address per day.
- **Monthly cap.** $10 a month (`ASSISTANT_MONTHLY_CAP_USD`). Each answer's cost is worked out from the token counts the API reports and added to the month's total; once the cap is reached, the AI pauses until the 1st.
- **Where the counts live.** Upstash Redis, through the Vercel Marketplace. It holds counts only: device ids, hashed network addresses and dollars. Nothing a student writes is stored on a server.

**Safeguards**

- Always labelled as AI.
- Never changes data without confirmation.
- A small fixed test set, built from open datasets, checks flashcard and quiz quality before the feature ships. Built in Milestone 5: `scripts/check-cards.mjs` runs flashcards from notes on five Wikipedia paragraphs from SQuAD and checks them by fixed rules (all five pass).
- The assistant's instructions keep it to schoolwork: it explains and outlines rather than writing graded work, asks for no personal details, and points a student who is unsafe or thinking of hurting themselves to a trusted adult and the 988 line.
- Moderation and reporting are in place before any release beyond the project team. Until 2026-12-08 an access code kept the AI to the people it was given to. Since then it is open to anyone with the address, held by the daily limits and the monthly cap, and the site stays unlisted.

### The path to MCP

- **Now:** the integration fields above, and all access through the repository interface.
- **School to VIVIT:** a server-side adapter reads the school's system (over MCP, or its API) and upserts by `source` and `externalId`. School items are read-only. The student's own notes and estimates sit beside them.
- **VIVIT to assistants:** the same typed tools the assistant uses are published as VIVIT's own MCP server.
- MCP runs on the server only. The current specification (2026-07-28) is stateless, so every tool takes explicit ids.

## 4. Milestones

Each milestone is one branch, one pull request and one tagged release.

| # | Milestone | What ships | Release |
|---|---|---|---|
| 0 | **Research and plan** | This document, the research, the mockup, the repository. | done |
| 1 | **Foundation** | Project scaffold. Design tokens and fonts from the seal. The app shell: ribbon, sidebars, tabs, status bar, resizable panels, command palette, and a phone layout with a bottom tab bar. Installable to the Home Screen, opens offline. Empty states. Lint, type-check and test scripts. Deployed. | `v0.1.0` |
| 2 | **Homework** | Courses and assignments: add, edit, complete, undo, delete. Quick add with the date picker and typed dates. Lists by due date and by course. Saved in the browser. The "needs attention" rules with unit tests. | `v0.2.0` |
| 3 | **Calendar** | Month and week views with assignments and tests on them. Add from a day. Reschedule by dragging. Test countdowns. | `v0.3.0` |
| 4 | **Today** | The Life Hub dashboard: needs attention, the week's load, next test, daily progress. Habits and goals with streaks. | `v0.4.0` |
| 5 | **Assistant** | The assistant panel. Plan my evening. Break an assignment into steps. Quick add in plain language. Flashcards and quizzes from notes. Confirmation before any change. | `v0.5.0` |
| 6 | **Study Arena** | Spaced repetition for flashcards (FSRS). Pomodoro focus timer. Mastery progress per test. | `v0.6.0` |
| 7 | **Level Up** | Workouts, sleep, habit history, savings and project goals. Private charts. | `v0.7.0` |
| 8 | **Campus XP, personal** | XP, levels and badges worked out from the student's own activity. Weekly challenges. No grades involved. | `v0.8.0` |
| 9 | **Accounts and sync** | Sign-in, a server database, moving local data across. *Needs the school's sign-off.* | `v0.9.0` |
| 10 | **Campus XP and Campus Social, shared** | Opt-in rankings. Polls, announcements, events, groups. Reporting and moderation. *Needs the school's sign-off.* | `v0.10.0` |
| 11 | **School integration** | An adapter for the school's system over MCP. The assistant can read school data. VIVIT's own MCP server. *Needs access from the school.* | `v1.0.0` |

Milestones 1 to 4 are the dashboard the brief asks for. Milestones 5 and 6 are the AI studying. Everything after that is the longer roadmap.

### Done means

**Milestone 1**
- The app runs locally with one command and builds without errors.
- The shell matches the mockup: ribbon, both sidebars, tabs, status bar.
- Both sidebars collapse and resize, and the layout is remembered.
- `Ctrl+K` opens the command palette and can switch views.
- Colours and type come from tokens. No colour value is written inline.
- On a phone: the bottom tab bar, drawers for the sidebar and the assistant, touch-sized controls, and nothing wider than the screen.
- It installs to the Home Screen on an iPhone (Share, Add to Home Screen) and on Android (Install), opens full screen with the torch icon, and opens with no connection.
- It is deployed, so it can be installed from a phone.
- Screenshots at phone, tablet and laptop sizes are in `docs/screenshots/`.

**Milestone 2**
- A student can add an assignment in under ten seconds, with or without the date picker.
- Assignments can be completed, undone, edited and deleted, and survive a page reload.
- Homework can be viewed by due date and by course.
- "Needs attention" groups items correctly. The rules are covered by unit tests with a fixed clock.
- A browser test covers add, complete and reload.

**Milestone 3**
- Assignments and tests appear on the month and week views on the right days.
- Selecting a day starts a new assignment due that day.
- Dragging an item to another day changes its due date.

**Milestone 4**
- Today brings together what needs attention, the week's load, the next test, the day's progress, habits and goals.
- Habits are set for chosen weekdays and ticked off on their page or on Today. The last two weeks can be filled in.
- A streak counts the due days done in a row, carries over days a habit is not due, and is flagged while today is still open. Needs attention lists a streak about to break under Life.
- A goal is a number kept up to date or a list of steps, with an optional deadline, and says whether it is ahead, on track or behind.
- It all stays after a reload, and browser tests cover it at phone and laptop size.

**Milestone 5**
- The assistant is labelled AI, asks for the access code once per device, and answers questions about the student's own work, streamed.
- It plans the evening, breaks an assignment into steps, adds homework described in plain words, and makes flashcards, and every change it proposes waits for Confirm, with Undo after.
- It can be asked from the panel, from an assignment, from Today, and from the command palette.
- Flashcards from typed notes or a photo of a page are checked by the student before they are kept, and a deck can be quizzed on the device with no AI call.
- The access code, the daily limits and the monthly cap are enforced on the server, and the flashcard check passes on the fixed passages.
- Browser tests cover the panel and the study screens with the AI's answers stood in for, at phone and laptop size.

**Milestone 6**
- Flashcards are reviewed with spaced repetition (FSRS): Again, Hard, Good or Easy, each saying when the card comes back, and the last answer can be taken back.
- Study, the deck panel and Today say how many cards are due, and each deck and test shows how well it is known (the average chance of recall).
- A focus timer of 15, 25 or 50 minutes runs from Study or the assistant's suggested order, shows on every page, stays right through a reload or a locked phone, and offers a 5-minute break when time is up.
- Needs attention flags a test in the next week that is under 60% known, or not studied at all, with the reason.
- Quiz scores are kept on each deck.
- Browser tests cover reviewing, mastery, tests at risk and the timer (with a stand-in clock), at phone and laptop size.

**Milestone 7**
- Level Up shows sleep, workouts, habit history, savings and projects, each with a chart worked out on the device, and says so: private to the student, on this device.
- A night's sleep is logged in a few taps (bedtime, wake-up, how it was), across midnight, and can be changed or removed. The chart shows the last 14 nights against an 8-hour line, with nights not logged left as gaps.
- Workouts: routines, sets ticked off with last time's numbers beside them, a rest timer, records, bests, and weights in pounds or kilograms. The chart counts workouts each week for 8 weeks.
- Every habit's history shows day by day for 26 weeks, for all habits or one, with today left open rather than counted as missed.
- A goal can be money saved or a lift. Each change to a goal's value is kept, so a savings goal is charted over time against its target; a lift goal follows the heaviest set in the workouts.
- Every chart has a tooltip on each mark (pointer, tap or arrow keys) and a table of the same numbers for screen readers, and nothing is wider than a phone's screen.
- Browser tests cover workouts, sleep, savings, habit history and the units, at phone and laptop size.

**Milestone 8**
- Campus XP shows the level and the way to the next, XP this week and today, a day streak, this week's three challenges, XP each week for 8 weeks (with a tooltip on each bar and a table), XP by source, every badge with the day it was earned, and how XP adds up. Grades never count.
- XP is worked out on the device from the student's own records, and taking work back takes its XP away.
- The weekly challenges come from the four weeks before, stay the same all week, and are worth 50 XP each. A student just starting gets three anyone can do.
- A new badge, challenge or level is announced once, without covering an Undo.
- Today shows the level and the challenges, the status bar the level and the streak, and the assistant can read them.
- Browser tests cover a student just starting, homework earning and losing XP, challenges from a month of history, and months of data fitting the screen, at phone and laptop size.

## 5. How progress is recorded

| Evidence | Where |
|---|---|
| Commit history, small and descriptive | The repository |
| One pull request per milestone, with screenshots and test output | GitHub pull requests |
| A tagged release per milestone | GitHub releases |
| A dated entry per working session: what was done, what was decided and why, what was learned | [devlog.md](devlog.md) |
| Screenshots of each milestone | `docs/screenshots/` |
| The roadmap as milestones and issues | GitHub, created once this plan is signed off |
| Changes to the plan | Commits to this file |

## 6. Risks and open questions

| Question | Why it matters | Blocks |
|---|---|---|
| Which system does the school run (Canvas, Google Classroom, PowerSchool, something else), and who approves access? | Decides what Milestone 11 connects to. | Milestone 11 |
| Will the school sign off on accounts, rankings, a social space and school data? | These involve student privacy. The decision is the school's. | Milestones 9 to 11 |
| Are any users under 13? | Changes the consent requirements and how the assistant may be offered. | Milestones 5 and 9 |
| Who pays for AI usage beyond the project team? | Cost grows with every student. | Wider release |
| May the project use the seal, and the torch on its own? | The seal belongs to the school. Until the school says yes, the app is deployed at an unlisted address for testing and kept out of search engines. Julian made the repository public on 2026-12-08, after presenting the project; the seal is in it, so the question is still the school's to answer. | Listing the app |
| What does the assessment require as evidence, and by when? | This plan assumes commits, pull requests, a devlog and screenshots. | Nothing, but worth confirming early |
| Five hubs is a large scope. | The plan puts the dashboard first so there is a complete, working product at Milestone 4 whatever happens after. | |
| Does Next.js 16 accept TypeScript 7? Is shadcn's new Base UI default stable for us? | Checked when the project is scaffolded. Fallbacks: TypeScript 6, the Radix option. | |
