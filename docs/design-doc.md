# Design doc: the app we build next

**Author:** Julian Hammon · **Draft 1, 2026-12-08** · **Status:** a proposal for the team to pick from

Five of us each built a student dashboard this term. Next we build one app together, and each of us writes a design doc first. This one is mine. It says what I would **keep** from VIVIT Dashboard, what I would **add** from the other dashboards, and what I would **change**.

![VIVIT Dashboard today: the assistant on a laptop, a tablet and a phone](screenshots/v081-assistant-overview.png)

*VIVIT Dashboard today. The assistant has put three changes on one card and is waiting for Confirm.*

**What I read first:** [Ethan's Personal Dashboard](https://github.com/ethanknudson2009-gif/Ethan-s-Personal-Dashboard), [Bryan's Studyboard](https://github.com/dockfam2019-lang/bryans-ai-mastermind-homework-tracker) and [Elias's Student Dashboard](https://github.com/hammonelias-ops/student-dashboard), next to my own two apps: VIVIT Dashboard (this repository) and Matrix Core, my personal dashboard. Ideas only. No code was copied. The fifth dashboard had not been shared when this was written.

---

## 1. The short version

**One app a student opens every day, for school, life and campus.** It works with no connection. Anything can be added in a few seconds by speaking or pointing the camera. An assistant can see everything and do anything, and nothing changes until the student taps Confirm.

| | |
|---|---|
| **Keep** | Everything saved on the device, working offline · the assistant that proposes and waits for Confirm, with Undo · Study Arena · Campus XP · "needs attention" as fixed rules · the school's gold, black and white |
| **Add** | Grades and trends · voice · camera and scanning · reminders · check-ins · timetable and attendance · a study planner · syllabus import · food · money from statements · a better gym · work · reading, journal, trackers, countdowns · forgiving streaks · the Life map · design choices · PDF reports · the school's gradebook and calendar · a helper that finds assignments missing from the gradebook |
| **Change** | No accounts → an optional school sign-in · one strong AI model for everything → free on the phone first, then the cheapest model that passes our tests · strict streaks → forgiving ones · one look → the school look by default, with others to choose · grades kept away from other people → *improvement* can be shared, by choice |

### Five rules for the whole app

1. **Ten seconds to add anything,** without typing if the student wants.
2. **No connection and no account needed** for anything personal. Signing in adds the school features.
3. **The assistant proposes, the student confirms.** Undo always follows.
4. **AI is the last tool, not the first.** Whatever rules on the phone can do for free, they do. (Section 4.)
5. **Calm.** No red, no guilt. Late work is shown by weight and wording, and streaks forgive a bad day.

## 2. Where the ideas come from

| App | By | What I take from it |
|---|---|---|
| **VIVIT Dashboard** | me | The base: offline, the assistant with Confirm and Undo, spaced-repetition study, Campus XP, the school's look |
| **Personal Dashboard** | Ethan | Talking to it from anywhere, the sentence sorter, reminders with snooze, the gym flow, food by voice, photo and barcode, the design gallery, a work section |
| **Studyboard** | Bryan | The Life map, the evening check-in, the study planner, A/B timetables and attendance, reading, journal, trackers, countdowns, money with subscriptions, forgiving streaks, opt-in boards |
| **Student Dashboard** | Elias | Real gradebook data, grade trends, the school calendar, the top three with reasons |
| **Matrix Core** | me | Food logging with a check step, and money from uploaded statements |

---

## 3. What the app does

In the last column of each table: **Yes** means VIVIT has it today, **Partly** means some of it, **No** means it is new.

### 3.1 School

| Feature | How it works | Idea from | In VIVIT now |
|---|---|---|---|
| **Homework** | Add, finish, undo, edit, delete. Lists by due date and by class. | VIVIT | Yes |
| **Needs attention** | Fixed rules, no AI: overdue, due today, tests at risk, coming up. Every item says why. New: "missing in the gradebook" and "class below its goal" push an item up, and the top three are named. | VIVIT, Elias | Partly |
| **Grades** | A grade and a goal for each class, a chart of each class over time, and "what do I need on the final?". | Ethan, Bryan, Elias | No |
| **Timetable** | Weekly, block or A/B rotating schedules. Today shows "in class now" and what is next. | Bryan, Ethan | No |
| **Attendance** | One tap a class: on time, late or missed. Shows the on-time rate and how many classes can still be missed. | Bryan | No |
| **Calendar** | Month and week, drag to move. New: the whole school year on one screen with breaks shaded, plus countdowns and birthdays. | VIVIT, Elias, Bryan | Partly |
| **Study Arena** | Spaced-repetition flashcards, quizzes, how well each test is known, a focus timer, cards from a photo of notes. | VIVIT | Yes |
| **Study planner** | Suggests study blocks before each due date and test: accept, move or dismiss. Warns about overloaded days and puts hard work in the student's best hours. It knows which decks are weak, so those tests get time first. Plain rules, no AI. | Bryan, VIVIT | No |
| **Syllabus import** | Drop in a syllabus as a PDF, a Word file or a photo. It proposes the class, its meeting times and every dated assignment and test. The student ticks what to keep. | Ethan, Bryan | No |
| **Reading** | Books, with the pages a day needed to finish on time. | Bryan | No |

### 3.2 Getting things in fast

The test for every screen: can a student add this in ten seconds without typing?

```mermaid
flowchart LR
  V["Speak"] --> S
  P["Camera"] --> R["Read on the phone, or one AI look"] --> S
  F["File"] --> S
  X["Siri Shortcut or share sheet"] --> I["Inbox"] --> S
  B["Barcode"] --> L["Label lookup"] --> C
  S["Sorter: which area, what, when"] --> C["Preview card: check, then save"]
  C --> D[("Saved on the device")]
```

| Way in | How it works | AI cost |
|---|---|---|
| **Speak** | A mic on every add box, and hold the centre button on any screen. One sentence can hold several things: "chem lab due Friday, benched 135 for three sets, spent 12 at Chipotle". A sorter splits it and files each part under school, gym or money. | None. The phone turns speech into text, and the sorter is rules. |
| **Talk from anywhere** | On an iPhone, a Shortcut: "Hey Siri, log it", the Action Button on newer iPhones, Back Tap or the Lock Screen. It takes one sentence and puts it in the student's Inbox. On Android, hold the app icon for a Talk shortcut. | None |
| **Point the camera** | At a worksheet or a whiteboard for an assignment, a syllabus page for a class, notes for flashcards, a meal for food, a receipt for money. The photo stays attached to what it made. | Printed text is read on the phone when it can be. Otherwise one small AI look. |
| **Scan** | A barcode becomes a food with the values from its label. | None |
| **Drop in a file** | A bank statement or a syllabus. | None for spreadsheets. A small AI read for messy PDFs. |
| **Share to it** | From another app, share text, a photo or a file into the Inbox. On an iPhone this goes through the same Shortcut. | None |

Whatever the way in, the last step is always the same **preview card**: what will be saved, where it will go, and one tap to save. A sorter will sometimes file a mixed sentence wrongly, so the card is never skipped. Things that arrive from outside the app wait in an **Inbox**, and deleted things stay in a **Trash** for 7 days.

### 3.3 Reminders and check-ins

| Feature | How it works | Idea from | In VIVIT now |
|---|---|---|---|
| **Reminders** | Notifications on the phone: a morning summary, tomorrow's preview the evening before, and one hour before something is due. Any item can have its own. | Ethan, Elias, Bryan | No |
| **Snooze and levels** | Snooze for 1 hour, 3 hours, tonight or tomorrow. Each item is Off, Gentle or Persistent, which keeps asking until it is done. | Ethan | No |
| **Quiet when it should be** | Nothing buzzes during a class on the timetable, on a school break, or after bedtime. | New, on top of the timetable and the school calendar | No |
| **Evening check-in** | One screen, about 30 seconds: tick off what got done, attendance (already set to on time), habits, mood. What is left moves to tomorrow. It opens by itself after a set time. | Bryan, Ethan | No |
| **Morning plan** | Pick the top three for the day from a suggested list. | Ethan | No |

What reminders need: on an iPhone the app has to be on the Home Screen (iOS 16.4 or later), and a small job on our server sends each one at its time.

### 3.4 Life

**Food.** The same way Matrix Core does it, plus Ethan's search.

| Feature | How it works | Idea from | In VIVIT now |
|---|---|---|---|
| **Four ways to add** | Describe it, photograph it, scan the barcode, or search. Each one ends at the same card: check the numbers, then save. | Matrix Core, Ethan | No |
| **The day** | A calorie ring and bars for protein, carbs and fat, against targets the student sets. Meals are sorted by the time of day. | Matrix Core, Ethan | No |
| **"Your usual"** | Foods eaten before, one tap to log again. A barcode scanned before reuses its numbers. | Matrix Core, Ethan | No |
| **Label values first** | Barcodes and packaged products come from Open Food Facts. Plain foods come from a USDA list kept inside the app. An AI estimate from a photo is marked as an estimate, with how sure it is. | Matrix Core, Ethan | No |

**Gym.** Ethan's flow, on top of what VIVIT has.

| Feature | How it works | Idea from | In VIVIT now |
|---|---|---|---|
| **A split with "up next"** | A weekly split, for example four days. The app knows which day comes next. | Ethan | No |
| **Live workout** | Opens filled in with last time's sets. Tick each set off, and a rest timer runs between them. | Ethan, VIVIT | Yes |
| **Exercise library** | A few hundred exercises grouped by muscle, with nicknames, so "bench" finds the barbell bench press. | Ethan | No |
| **Coach line** | A plain rule, not AI: "3×10 at 135 felt easy. Try 140." | Ethan | No |
| **Records and charts** | Personal records, a chart for each lift, workouts a week. | VIVIT, Ethan | Partly |
| **Say a workout** | "Bench 135 for three sets of ten, then squats 185 for five." A past workout can be fixed the same way. | Ethan | No |

**Money.** Upload a statement, get a budget and graphs.

| Feature | How it works | Idea from | In VIVIT now |
|---|---|---|---|
| **Upload a statement** | Drop in a file from a bank, a card or Cash App. The app finds the columns itself, shows a preview, and lets the student flip plus and minus if it guessed wrong. | Matrix Core, Ethan | No |
| **Safe by default** | Account numbers are removed before anything is saved. The same file uploaded twice counts once. Spreadsheet files are read on the phone and go nowhere. | Matrix Core | No |
| **Sorting** | Each charge gets a tidy merchant name and a category. Fix one, and the app remembers that merchant. | Matrix Core | No |
| **Budgets** | A monthly limit for each category, and "safe to spend today". | Matrix Core, Bryan | No |
| **Subscriptions** | Found from charges that repeat: the price, the next renewal, price rises, and ones not used lately. | Matrix Core, Bryan | No |
| **Graphs** | Spending by month for a year, where it went by category, top merchants, money in against money out, and each savings goal over time. | Matrix Core, VIVIT | Partly |
| **Ideas** | "Could save": plain suggestions from subscriptions, price changes, and how this month compares with the last three. | Matrix Core | No |

**Work.** This one needs the most design, because every student's work is different. My starting point is one flexible shape:

- **A job is like a class:** a name, a colour, and a pay rate if it has one.
- **Shifts** go on the calendar. Hours times the rate becomes income in Money.
- **Tasks** use the same list as homework, with due dates and reminders.
- **Hours** can count toward a target, for service or practice hours.
- Three ready-made setups: an hourly job, my own business, and service hours.

Build shifts, tasks and hours first, then see what students use.

**The rest.**

| Feature | How it works | Idea from | In VIVIT now |
|---|---|---|---|
| **Journal** | A daily prompt, three good things, and a year in pixels: one colour a day. | Bryan | No |
| **Trackers** | Water, steps, screen time, scripture study, weight, or any number the student makes up, each with a goal and a chart. | Bryan | No |
| **Countdowns and birthdays** | On Today and on the calendar. | Bryan | No |
| **Habits, goals, sleep** | As they are now. | VIVIT | Yes |
| **Forgiving streaks** | One missed day is forgiven. Freezes can be saved up. Vacation mode pauses everything, and a school break on the calendar pauses school streaks by itself. | Bryan | No |

### 3.5 The assistant

| It can | How | In VIVIT now |
|---|---|---|
| **See everything on the device** | Whatever the screens hold: homework, habits, study, sleep and workouts today, and each new area as it is added. | Yes |
| **Propose any change** | One card in plain words. Confirm makes every change or none. Undo follows. | Yes |
| **Be talked to** | Hold the centre button on any screen and speak. It can answer out loud in the phone's own voice. | No |
| **Be reached from anywhere** | The Shortcut from section 3.2. Logging works for everyone. Asking a question and hearing the answer without opening the app needs sync turned on, because the answer comes from the student's records. | No |
| **See what the student sees** | Camera mode: a live viewfinder. Ask out loud and it looks at one frame. | No |
| **Make files** | "Make a report for my advisor for the last month." | No |
| **Read school data** | Through the gradebook connection, read-only. | No |

**Camera mode looks when asked.** It does not watch all the time, and section 4 shows why. What it is for: "add this worksheet", "what is this problem asking?", "make cards from this page", "log this meal".

**The advisor report.** A PDF built on the phone:

- For each class: the grade now, its trend, work on time, anything missing.
- Attendance, study time, and the tests coming up with how ready the student is.
- Habits, sleep and goals, only if the student ticks them.
- The student picks the sections and reads it first, then sends it from the phone's share sheet. The app never sends it.
- Numbers from the gradebook are marked as the school's. Numbers the student typed are marked as self-reported.

Other files it can make the same way: the week's plan, printable flashcards, grades as a spreadsheet, the calendar as a calendar file.

**Rules that stay:** it is always labelled as AI. It explains and outlines, and does not write graded work. A student who is unsafe is pointed to a trusted adult and the 988 line.

### 3.6 Campus: school data and other people

**The gradebook.** The plan is a gradebook MCP: a connection the school's gradebook offers, which our server talks to. What we need from it:

| We need | For |
|---|---|
| My classes, with the teacher and the period | Setting up classes with nothing to type |
| My grade in each class, and each scored assignment | Grades, trends, the final-exam calculator |
| The assignments for each class, with due dates | Homework that fills itself in |
| What is missing or late | Needs attention |
| Attendance, if the gradebook has it | The attendance screen |
| For teachers only: add an assignment | The missing-assignment helper, below |

- School items cannot be edited by a student. Their own notes, time estimates and steps sit beside them.
- Each student sees their own records and nobody else's. Signing in with the school account decides that.
- The connection runs on our server only.
- VIVIT's records already carry the fields this needs (`source`, `external_id`, `read_only`).

**The school calendar.**

- **Built in.** The whole school year ships inside the app, so it shows with no connection: semesters, breaks, Friday School, concerts, trips. Elias has already typed in 2026 to 2027.
- **Kept up to date.** People the school picks as editors change it in the app. Every change records who and when, and can be undone. Everyone else gets it the next time they are online.
- **Suggestions.** Any student can suggest a change, and an editor accepts it.
- Personal events sit on top. Breaks pause reminders and school streaks.

**The missing-assignment helper.** Teachers have a hard time getting everything into the gradebook, and students end up typing the same assignment in one by one. So when several students have added the same assignment and the gradebook has not, the app offers to add it for the teacher.

```mermaid
sequenceDiagram
  participant S as Students in one class
  participant A as Our server
  participant G as Gradebook
  participant T as Teacher
  S->>A: 3 or more add "Lab 4 report, due Friday"
  A->>G: Is there an assignment like this?
  G-->>A: No
  A->>A: Build one draft from all of them
  A->>T: 5 students added this. Add it to the gradebook?
  T-->>A: Add, or edit first, or "not an assignment"
  A->>G: Create the assignment
  G-->>S: It shows for the whole class
```

- **The match:** same class, a similar title, due within a day of each other, and nothing like it in the gradebook.
- **The draft:** the most common title, the due date most of them agree on, the type, and the details put together. It shows how many students added it.
- **The teacher decides:** Add, Edit then add, or Not an assignment. Nothing reaches the gradebook without a yes, and a no stops it asking again.
- **After a yes:** it shows for the whole class as a school item. Each student's own copy joins it and keeps its notes.
- **While waiting:** classmates who do not have it yet see "4 classmates added this. Add it?".
- **Limits:** only the class, title, due date and type are compared, never notes. A student can mark an assignment private. One student alone cannot set it off.

**Campus XP and Campus Social.**

| Feature | How it works | Idea from | In VIVIT now |
|---|---|---|---|
| **Campus XP** | Points for work put in, never for grades, worked out on the phone. Levels, badges, three weekly challenges. | VIVIT | Yes |
| **Boards** | Opt in. School, grade, class by a join code, and friends. Only four weekly numbers leave the phone: XP, focus minutes, work on time, best streak. "Leave and delete" removes them. | Bryan | No |
| **Grade trends, shared** | Each student's own grade charts stay private. A separate opt-in board shows *improvement* this month ("+4 points"), never the grade. A class can see its own average over time with nobody named. | Elias, new | No |
| **Campus Social** | Polls, club and sports news, events, interest groups. Reporting and moderation from day one. | VIVIT's plan | No |

### 3.7 How it looks

| Part | What I want | Idea from |
|---|---|---|
| **The default look** | The school's: gold on black with white text, and a serif for titles. Gold means "act here". | VIVIT |
| **Design choices** | A gallery in Settings, tap to try: colour themes including a light one, how Today is laid out, which screen opens first, how dense the lists are. Every theme is checked for contrast before it ships. | Ethan |
| **Tone** | Gentle, balanced or strict wording for reminders and check-ins. | Bryan |
| **Life map** | The student in the middle and a ball for each part of life. A ball grows with the last 7 days of activity and gets a ring when today is on track. Tap for a summary, tap again to open. A list view does the same job on a small screen and for a screen reader. | Bryan |
| **Today** | "Three things need you tonight", in class now, the top three, the next test and the day's check-in. Cards can be moved or hidden. | VIVIT, Ethan, Matrix Core |
| **Getting around** | On a phone, five tabs: Today, School, the centre button (tap for the assistant, hold to talk), Life and Campus. On a laptop, the sidebar and `Ctrl+K`. | VIVIT, Ethan |
| **Small touches** | Swipe right for done and left for tomorrow, a check-off that feels good, counts on the tabs, an "all clear" screen. | Ethan |

How we pick: build a few versions of the Life map and the new Today as quick mock-ups and score them before writing real code, the way Bryan scored 40 screens. Run accessibility checks on every screen in every theme.

---

## 4. AI, and keeping the cost near zero

I wanted a model that runs on the phone so the AI costs nothing. Here is what is true today, and the plan that gets closest.

### What a phone can run for free

- **A full assistant on the phone: not yet.** The assistant has to reason over a student's whole record and pick the right one of dozens of tools. Models small enough for a phone's browser, about a 1 GB download, are not reliable at that.
- **iPhones can run small models** in the browser, and faster since iOS 26, but memory is tight. Reports put the limit near 256 MB for one block of graphics memory on older iPhones, and iOS closes a page that uses too much.
- **Laptops with Chrome have a free model built in** (Gemini Nano), on Windows, Mac, Linux and Chromebook Plus. It needs 22 GB of free disk and either a strong graphics card or 16 GB of memory. It is not on any phone.
- **Small, single-job models do work on phones:** speech to text, naming what is in a photo, reading printed text. Each is a one-time download of tens of megabytes up to about 150, then free and private.

None of this has been tested on a real iPhone by me yet. That test comes before any promise.

### The plan: five steps, cheapest first

| Step | What runs | Cost | Used for |
|---|---|---|---|
| **1. No AI** | Rules on the phone | Free, instant, offline | The sentence sorter, dates like "Friday 5pm", needs attention, the study planner, the coach line, statement spreadsheets, categories, charts, PDF reports |
| **2. The phone itself** | Its own dictation, camera and voice | Free | Speech to text, reading answers out loud, barcodes |
| **3. Small models on the phone** | Downloaded once | Free after the download | Speech to text where the browser has none, naming a photo, reading printed text |
| **4. The cheap cloud model** | Claude Haiku 5.5 | $0.10 in, $0.50 out, for a million tokens | The assistant, photo questions, messy syllabuses and statements, flashcards |
| **5. The strong cloud model** | Claude Opus 5.5 | $4 in, $20 out | Only a job the cheap one fails our tests on, or when the student asks it to think harder |

Most of the new features sit in steps 1 and 2 and cost nothing. Voice costs nothing either: the phone turns speech into text before anything is sent.

### What one use costs

VIVIT uses the strong model, Claude Opus 5.5, for everything today. The cheap one, Claude Haiku 5.5, is 40 times cheaper.

| One use | Strong model | Cheap model |
|---|---|---|
| A question to the assistant | about 2 cents (measured in VIVIT) | under a tenth of a cent |
| A photo question, photo shrunk on the phone first | about 1 cent | about 0.03 cents |
| A photo question, full-size photo | about 2.5 cents | about 0.06 cents |
| Live camera for 10 minutes, one frame a second | about $2 | about 6 cents |
| What $10 a month buys | about 500 questions | well over 10,000 |

- Only the first row's 2 cents is measured. The rest are worked out from the published prices, with about 100 tokens of instructions and a short answer for each photo. They need measuring before anyone relies on them.
- A photo costs its width divided by 28, times its height divided by 28, in tokens. Shrunk to 1024 by 768 that is about 1,000 tokens. A full-size photo stops at 4,784.
- **A school of 100 students,** each asking 10 questions and 5 photo questions a school day, for 22 school days: roughly $15 to $25 a month on the cheap model, and about $550 on the strong one.
- The cheap model's price is five times higher for a question over 100,000 tokens. Ours stay small, because the model only gets the records it asks for.
- Jobs that can wait, like reading a syllabus overnight, can run at half price.

### So, camera mode

**It is affordable if it looks when asked.** Twenty photo questions a day cost about half a cent a day on the cheap model. Watching all the time on the strong model would use a whole month's $10 in under an hour. The model takes still pictures, not video, so "live" always means sending frames one at a time.

### What has to be true first

- **The cheap model passes our tests.** VIVIT has two: the flashcard check on five passages, and the script that asks the real assistant questions. I have not run them on the cheap model yet. Each job moves only when it passes.
- **The guards stay:** Confirm before any change, a daily limit for each device, a monthly cap, and a clear mark whenever something is sent to AI.
- **The app still works at the cap.** Everything in steps 1 to 3 keeps going.

### Two other ways to pay nothing

- **The student's own Claude plan,** through a connector, the way Ethan does it. It costs us nothing, but only helps students who pay for a plan. Worth offering as an extra.
- **The school covers a monthly cap.** At the numbers above this is small. It is the school's call.

---

## 5. Data, accounts and privacy

1. **The phone holds the student's records,** and the app works with no connection. VIVIT and Studyboard both work this way.
2. **Nothing personal needs an account.**
3. **Signing in with the school account** turns on what needs a server: sync between phone and laptop, the gradebook, the shared calendar, boards and Campus Social, the missing-assignment helper, and asking the assistant from anywhere.
4. **A backup file** the student can save and restore, for anyone who never signs in. VIVIT has no backup today, so a lost phone loses everything.

```mermaid
flowchart LR
  P["ON THE PHONE OR LAPTOP<br/>The screens<br/>The student's records<br/>Rules: sorter, planner, scoring, charts<br/>Small models: speech, photos, printed text"]
  S["OUR SERVER<br/>A small API<br/>The reminder job<br/>Sync, boards, calendar, inbox"]
  AI["CLOUD MODEL"]
  GB["SCHOOL GRADEBOOK"]
  P -- "questions, photos, a sentence from Siri, sync when signed in" --> S
  S -- "notifications" --> P
  S -- "only what a question needs" --> AI
  S -- "read, and writes a teacher approved" --> GB
```

**What leaves the phone, feature by feature:**

| Feature | What is sent | Kept on our server? |
|---|---|---|
| A question to the assistant | The question, with a snapshot of the student's records. Our server passes on only the parts the model asks for. | No |
| A photo question | One shrunken photo | No |
| Speech | Handled by the phone's own dictation, the same as dictating a text message | No |
| Reminders | The phone's notification address, the time, and the words to show | Until it is sent |
| Talk from anywhere | The sentence | Until the phone collects it |
| Sync, signed in | The student's records, readable only by that student | Until they delete their account |
| Boards, opted in | Four weekly numbers and a display name | Until they leave |
| Missing-assignment helper | The class, title, due date and type of assignments not marked private | Until it is settled |
| Gradebook | Nothing new is sent. School records are read and shown. | A copy on the phone only |

One thing to know about iPhones: Safari and an app on the Home Screen keep separate storage, so a Shortcut cannot drop a sentence straight into the app. It goes to the student's private inbox on our server, and the app collects it.

---

## 6. Build order

Each step is a working app.

| Step | What ships | Needs |
|---|---|---|
| **1. One base** | One codebase and one data model. Homework, the calendar, Study Arena and the assistant carried over. A backup file. | The team's choice of base |
| **2. School, by hand** | Grades, the final-exam calculator, timetable, attendance. Voice, the sorter and the Inbox. Reminders and the two check-ins. | Nothing from the school |
| **3. Faster and smarter** | The study planner, syllabus import, camera mode, PDF reports. The cheap model, job by job as it passes. | Tests on real phones |
| **4. Life** | Food, the gym upgrade, money from statements, trackers, journal, reading, countdowns, forgiving streaks, a first work section. | Nothing from the school |
| **5. The look** | The Life map and the design gallery. | Mock-ups scored first |
| **6. School, for real** | Sign-in and sync, the gradebook connection, the shared school calendar. | The school's yes, and the gradebook MCP |
| **7. Campus** | Boards, the improvement board, Campus Social, the missing-assignment helper. | The school's yes, and teachers on board |

Steps 1 to 5 need nothing from the school, so they can start now.

## 7. What needs the school's yes

| What | Why it is the school's call |
|---|---|
| Accounts and sync | Student records on a server |
| The gradebook connection, and who approves it | It is the school's system and the students' records |
| Asking teachers to approve assignments | It adds to their work, even if only a tap |
| Boards, and sharing grade improvement | Rankings among students, and grades are records |
| A food and calorie log | Some students should not be counting calories. Targets are optional, nothing turns red, and the app never suggests eating less. |
| The camera in class | A photo can catch other students |
| Students under 13 | It changes consent for accounts and for AI |
| Who pays for AI | Section 4 |
| The seal | Still unanswered from VIVIT |

## 8. Decisions still open

| Decision | My pick | Why |
|---|---|---|
| Which screen opens first | Today on a phone, with the Life map one tap away and a setting to swap them | The map gets crowded on a small screen |
| The base to build on | Next.js, records on the device, Supabase for sign-in and shared data | Three of the four apps use Next.js, two keep records on the device, two use Supabase |
| Which AI model | The cheap one, for every job it passes our tests on | 40 times cheaper |
| How many students set off the missing-assignment helper | 3 | Enough that one student cannot do it alone |
| How the teacher is asked | Wherever teachers already look. Ask two teachers before building it. | If it is one more place to check, it will not get used |
| The work section | Start with shifts, tasks and hours | Learn from what students use |
| Is the game layer on at the start | On, and easy to turn off | VIVIT has it on. Studyboard makes it opt-in. |
| The app's name | Open | |

## 9. Left out of this draft

Good ideas I did not pick. Any of them can come back.

- Bedtime worked back from tomorrow's first class, with a wind-down reminder (Bryan).
- A weekly review, the school-against-life chart and the mood check (Bryan).
- "Start for 5 minutes" and focus sounds (Bryan).
- Sharing a class with a classmate as a file (Bryan).
- Notes kept in Obsidian (Elias).
- Study battles and shared study guides (VIVIT's own plan).

## 10. Sources

- The three repositories linked at the top, read on 2026-12-08, and VIVIT's own [plan](plan.md) and [devlog](devlog.md).
- AI prices and how photos are counted: Anthropic's [pricing](https://platform.claude.com/docs/en/about-claude/pricing) and [vision](https://platform.claude.com/docs/en/build-with-claude/vision) pages, checked on 2026-12-08.
- Chrome's built-in model and what it needs: [the Prompt API](https://developer.chrome.com/docs/ai/prompt-api).
- Models in a phone's browser: [WebGPU in the major browsers](https://web.dev/blog/webgpu-supported-major-browsers), the [WebKit report on memory](https://bugs.webkit.org/show_bug.cgi?id=275958), and [a 2026 write-up of the limits](https://tianpan.co/blog/2026-04-17-browser-native-llm-inference-webgpu).
- Notifications on an iPhone: Apple's [web push guide](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers).
- Food labels: [Open Food Facts](https://openfoodfacts.github.io/openfoodfacts-server/api/).

*Written with Claude Code. It read the four repositories and the price lists and drafted this from my notes. The choices are mine.*
