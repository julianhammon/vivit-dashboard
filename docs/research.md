# Research

Milestone 0. All figures checked on **2026-11-10**.

**Method.** The research was AI-assisted (Claude Code): four research passes ran in parallel across GitHub, Hugging Face, MCP and the component ecosystem. Every repository and model figure quoted below was then re-checked directly against the GitHub API and the Hugging Face Hub API, and the key documentation claims were re-read at the source. Anything that could not be confirmed that way is listed under [Not independently verified](#9-not-independently-verified) rather than stated as fact.

## 1. Summary: what we take from each source

| Source | What we take |
|---|---|
| **Obsidian** | The interface anatomy (ribbon, sidebars, tabs, status bar, command palette) and the way it is themed: one neutral scale, one accent colour, a 4 px grid. |
| **GitHub, reference apps** | No strong open-source student dashboard exists. The good ideas are spread over small projects: a single "next up" action, Overdue / Today / Upcoming grouping, a weekly load chart, per-course progress. |
| **GitHub, components** | A current, maintained library exists for every part we need. Nothing has to be invented. |
| **Hugging Face** | Purpose-built question-generation models are stale. Hugging Face earns its place for evaluation data, private in-browser search over notes, and as a cheaper fallback, not for the main generation. |
| **MCP** | The protocol became stateless in July 2026. School-system servers exist but are all third-party. The data model needs a few integration fields from the first day. |
| **Privacy and safety** | Accounts, rankings, social features and school data all need the school's sign-off first. The first version keeps data on the student's own device. |
| **The seal** | Gold `#E9B400` on black is a very high-contrast pairing. The lettering is a Garamond-style serif. |

## 2. Obsidian's interface

Read from Obsidian's own documentation sources: [obsidian-help](https://github.com/obsidianmd/obsidian-help) (user interface pages) and [obsidian-developer-docs](https://github.com/obsidianmd/obsidian-developer-docs) (CSS variable reference).

**Anatomy of the workspace**

| Part | What Obsidian does | What we do with it |
|---|---|---|
| Ribbon | A vertical strip of icons on the far left for common commands. It stays visible when the sidebar is collapsed. | One icon per hub: Life Hub, Study Arena, Level Up, Campus XP, Campus Social. Settings and help at the bottom. |
| Left sidebar | Collapsible. Holds the file explorer and other tabs. | Navigation for the current hub, the course list, and a small month calendar that doubles as the date picker. |
| Tabs and tab groups | Any number of tabs. Groups can be split, resized and rearranged, and the layout persists. | Views open as tabs (Today, Homework, Calendar). Fixed regions first; split panes later. |
| Right sidebar | Collapsible. Holds context for the current note (backlinks, outline). | The AI assistant, aware of whichever view is open. |
| Status bar | Small pieces of information at the bottom of the window. | Save state, streak, level, focus timer. |
| Command palette | `Ctrl+P`. Fuzzy search over every command. Recently used commands come first. Commands can be pinned. | `Ctrl+K`, because `Ctrl+P` prints in a browser. Search, navigation and "ask the assistant" in one box. |

**How Obsidian is themed**

| Token | Obsidian's default | Ours |
|---|---|---|
| Neutral scale | `--color-base-00` to `--color-base-100`. In dark mode it runs from `#1c1c1c` to `#dadada`. | Same idea, anchored at true black: `#0a0a0a` up to `#f3f3f3`. |
| Accent | One colour held as hue, saturation, lightness (258, 88%, 66%). The user can change it. | The seal gold, `#E9B400`. |
| Spacing | A 4 px grid (`--size-4-1` = 4 px, `--size-4-4` = 16 px). | Same. |
| Radii | 4, 8, 12, 16 px. | 4 and 8 px. |
| Interface text | Fixed sizes: 12, 13, 15, 20 px. | 13 px base, 12 px for meta. |
| Icons | [Lucide](https://lucide.dev). | Lucide. |

What makes it feel the way it does: almost everything is neutral, the accent colour is used rarely and only for things you can act on, dividers are single hairlines instead of shadows, and every action is reachable from the keyboard.

## 3. GitHub: reference apps

**Finding:** the closest matches to a student dashboard are small projects (10 to 255 stars). No single project covers homework, calendar, habits, gamification, study tools and social. We borrow patterns, not code.

| Project | Stars | Last push | Licence | What we learn from it |
|---|---|---|---|---|
| [Limecore-Studio/StudyDesk](https://github.com/Limecore-Studio/StudyDesk) | 32 | 2026-11-06 | MIT | Answers "what do I do right now?" with one **Next up** action, then Today / This week / Later. |
| [sudoguy47/Uniro](https://github.com/sudoguy47/Uniro) | 12 | 2026-10-28 | MIT | A **weekly load chart** (seven bars, one per day), a card for the nearest deadline, Overdue / Today / Upcoming badges. |
| [UseBetterCanvas/canvas-task-extension](https://github.com/UseBetterCanvas/canvas-task-extension) | 10 | 2025-09-12 | MIT | Per-course progress for the week, and an "unfinished" list. |
| [UseBetterCanvas/bettercanvas](https://github.com/UseBetterCanvas/bettercanvas) | 255 | 2025-05-07 | AGPL-3.0 | Students install an extension just to get a better due list and theming on top of their LMS. That is the demand we are building for. |
| [HeliumEdu/platform](https://github.com/HeliumEdu/platform) | 12 | 2026-11-09 | Apache-2.0 | A mature planner data model: classes, homework, grades, notes. |
| [HabitRPG/habitica](https://github.com/HabitRPG/habitica) | 14,301 | 2026-11-10 | GPL-3.0 | The reference for gamified productivity: XP and levels, task priority multipliers, challenges, group chat with flagging. |
| [super-productivity/super-productivity](https://github.com/super-productivity/super-productivity) | 23,576 | 2026-11-10 | MIT | Time tracking and a Pomodoro timer attached to tasks. |
| [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | 865 | 2026-11-10 | MIT | A TypeScript implementation of the FSRS spaced-repetition scheduler. We use it directly for flashcards. |
| [ankitects/anki](https://github.com/ankitects/anki) | 32,722 | 2026-11-10 | see repo | The reference flashcard app. Design reference only. |
| [iSoron/uhabits](https://github.com/iSoron/uhabits) | 10,403 | 2026-10-22 | GPL-3.0 | A **habit strength score** in place of a strict streak, so one missed day does not wipe out progress. |
| [wger-project/wger](https://github.com/wger-project/wger) | 7,260 | 2026-11-09 | AGPL-3.0 | Workout routines and body measurement logs. |
| [logseq](https://github.com/logseq/logseq), [siyuan](https://github.com/siyuan-note/siyuan), [Trilium](https://github.com/TriliumNext/Trilium), [AFFiNE](https://github.com/toeverything/AFFiNE), [AppFlowy](https://github.com/AppFlowy-IO/AppFlowy), [outline](https://github.com/outline/outline) | 38k to 79k each | 2026-11 | mostly AGPL-3.0 | Obsidian-like shells. They share the same structure: collapsible sidebar, tabs and split panes, command palette. |

**Licence note.** Habitica, uhabits, wger, Logseq, SiYuan, Trilium and AppFlowy are GPL or AGPL. We can learn from how they work. We do not copy their code.

**Patterns for "see what needs attention"**

1. One clear next action at the top, not just a list (StudyDesk).
2. Three fixed urgency groups: Overdue, Today, Coming up (Uniro).
3. A weekly load chart so heavy days are visible in advance (Uniro).
4. Progress per course for the current week (canvas-task-extension).
5. A countdown to the next test or deadline (Uniro).

**Gamification, for later milestones**

- Make the first levels quick to reach, then slow the curve (Habitica).
- Weight XP by the size or priority of the task (Habitica).
- Put diminishing returns on bonuses so they cannot grow without limit (Habitica).
- Prefer a strength score to an all-or-nothing streak (uhabits).
- Leaderboards invite cheating. We plan our own rules: daily caps, and XP only from activity, never from grades.

## 4. GitHub: components and stack

Package versions are the current npm releases on 2026-11-10.

| Need | Choice | Version | Repo, stars, licence | Why |
|---|---|---|---|---|
| Framework | Next.js (App Router) + React | 16.4.6 / 19.3.1 | | One codebase for the interface and the server routes that the AI needs. |
| Styling | Tailwind CSS | 4.3.5 | | Design tokens as CSS variables, which is how Obsidian themes itself. |
| Interface toolkit | shadcn/ui | CLI 4.23.0 | [shadcn-ui/ui](https://github.com/shadcn-ui/ui), 127,840, MIT | Components are copied into our repo, so we own and restyle every one. |
| Date picker, small calendar | shadcn Calendar on react-day-picker | 10.0.2 | [gpbl/react-day-picker](https://github.com/gpbl/react-day-picker), 6,869, MIT | The standard pairing. |
| Typed dates ("fri 5pm") | chrono-node | 2.10.3 | [wanasit/chrono](https://github.com/wanasit/chrono), 5,303, MIT | Quick add without touching the picker. |
| Full calendar | Schedule-X, to be confirmed by a short trial | 4.9.1 | [schedule-x/schedule-x](https://github.com/schedule-x/schedule-x), 2,610, MIT | Has a shadcn theme and a drag-and-drop plugin. Alternative: [FullCalendar](https://github.com/fullcalendar/fullcalendar), 20,762. |
| Resizable panes | react-resizable-panels | 4.21.0 | [bvaughn/react-resizable-panels](https://github.com/bvaughn/react-resizable-panels), 5,476, MIT | What shadcn's Resizable component wraps. |
| Draggable tab groups (later) | dockview | 8.9.0 | [dockview/dockview](https://github.com/dockview/dockview), 3,519 | Built for Obsidian-style layouts that can be saved and restored. |
| Command palette | cmdk | 1.1.1 | [dip/cmdk](https://github.com/dip/cmdk), 13,106, MIT | What shadcn's Command component wraps. Quiet since late 2025 but stable. |
| Widget grid (later) | react-grid-layout | 2.3.0 | [react-grid-layout](https://github.com/react-grid-layout/react-grid-layout), 22,491, MIT | Drag and resize widgets, layout stored as JSON. |
| Charts | shadcn Charts on Recharts | 3.10.1 | [recharts/recharts](https://github.com/recharts/recharts), 27,694, MIT | Progress rings, bars, sparklines in the same theme. |
| Icons | Lucide | 1.71.0 | [lucide-icons/lucide](https://github.com/lucide-icons/lucide), 25,686, ISC | The icon set Obsidian uses. |
| Data on the device | Dexie (IndexedDB) | 4.4.7 | [dexie/Dexie.js](https://github.com/dexie/Dexie.js), 14,679, Apache-2.0 | Real tables and queries in the browser. Rows carry ids and timestamps so they can sync to a server later. |
| Interface state | Zustand | 5.1.0 | [pmndrs/zustand](https://github.com/pmndrs/zustand), 58,914, MIT | Open tabs, panel sizes, preferences. |
| Spaced repetition | ts-fsrs | 6.0.0 | see section 3 | |
| AI | Anthropic TypeScript SDK | 1.8.0 | [anthropics/anthropic-sdk-typescript](https://github.com/anthropics/anthropic-sdk-typescript), 2,174, Apache-2.0 | The official SDK for Claude, called from server routes only. |
| Validation | Zod | 4.6.7 | | One schema for forms, stored data and AI output. |
| Tests | Vitest, Playwright | 5.1.0 / 1.65.0 | | Unit tests for the rules, browser tests for the flows. |

Two things in the ecosystem changed recently and affect the build:

- **shadcn/ui now defaults to Base UI primitives** ("Base UI as the Default", [July 2026 changelog](https://ui.shadcn.com/docs/changelog)). Radix is still offered.
- **shadcn/ui ships its own chat components** ("Components for Chat Interfaces", June 2026) and, as of October 2026, its own AI Elements, which replace the older AI SDK Elements. That gives us an assistant panel in the same toolkit as everything else.

## 5. Hugging Face

**Models built for question generation are not worth using.** The most-downloaded one, [lmqg/flan-t5-base-squad-qag](https://huggingface.co/lmqg/flan-t5-base-squad-qag) (28,689 downloads, CC-BY-4.0), was last modified in February 2023. The most-liked, [mrm8488/t5-base-finetuned-question-generation-ap](https://huggingface.co/mrm8488/t5-base-finetuned-question-generation-ap) (118 likes, 686 downloads), dates from the same period. They write single-sentence questions lifted from the text. A general model does this better and also explains, rewrites and adjusts difficulty. Searches for flashcard-specific models found nothing with real use.

**Where Hugging Face does fit**

| Use | What | Detail |
|---|---|---|
| Search over a student's own notes, in the browser | [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) | 4.48M downloads, Apache-2.0. Runs with transformers.js, so notes never leave the device and each search is free. |
| Same, multilingual | [Xenova/multilingual-e5-small](https://huggingface.co/Xenova/multilingual-e5-small), [granite-embedding-97m-multilingual-r2](https://huggingface.co/onnx-community/granite-embedding-97m-multilingual-r2-ONNX) | 457,799 and 2,958 downloads. Useful for language classes. |
| Checking the quality of generated flashcards and quizzes | [rajpurkar/squad](https://huggingface.co/datasets/rajpurkar/squad), [allenai/ai2_arc](https://huggingface.co/datasets/allenai/ai2_arc), [HuggingFaceTB/openstax_paragraphs](https://huggingface.co/datasets/HuggingFaceTB/openstax_paragraphs) | CC-BY-SA-4.0, CC-BY-SA-4.0, CC-BY-4.0. A small fixed test set built from these, before the feature ships. |
| A cheaper open model behind the same interface | For example [openai/gpt-oss-120b](https://huggingface.co/openai/gpt-oss-120b) through Hugging Face Inference Providers | 2.41M downloads, Apache-2.0. A fallback if cost becomes the constraint. |
| A fully private mode | Small models in the browser, such as [Qwen3.5-0.8B](https://huggingface.co/onnx-community/Qwen3.5-0.8B-ONNX) or [Gemma 4 E2B](https://huggingface.co/onnx-community/gemma-4-E2B-it-ONNX) | Both Apache-2.0. A large first download and clearly weaker output. An option for later, not a default. |
| Validating mastery tracking | [anki-revlogs-10k](https://huggingface.co/datasets/open-spaced-repetition/anki-revlogs-10k), [FoundationalASSIST](https://huggingface.co/datasets/ASSISTments/FoundationalASSIST) | Both gated. FoundationalASSIST is CC-BY-NC-4.0. Reference only. |

**Licences to avoid:** [allenai/sciq](https://huggingface.co/datasets/allenai/sciq) is CC-BY-NC-3.0 (non-commercial) and [ehovy/race](https://huggingface.co/datasets/ehovy/race) has custom terms.

**Tooling.** transformers.js is published as `@huggingface/transformers` (4.3.2; [repo](https://github.com/huggingface/transformers.js), 16,411 stars, Apache-2.0) and can run models on WebGPU. Hugging Face also runs an [MCP server](https://huggingface.co/docs/hub/hf-mcp-server).

**Demos.** No flashcard or quiz generator among Hugging Face Spaces has real traction (the best found had about 19 likes). They all follow one flow: a topic or pasted text goes in, a list of question-and-answer items comes out as JSON, and the page renders them as cards.

**Conclusion.** Claude does the generating and tutoring. Hugging Face supplies the test data, the private note search, and a fallback.

## 6. MCP and school systems

**The protocol.** The current specification revision is **2026-07-28** ([changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)). The changes that matter to us:

- It is now **stateless**. The handshake and the session id are gone. Every request carries its own protocol version and capabilities.
- Transport is Streamable HTTP. The older HTTP+SSE transport is deprecated.
- A server that needs more input returns `input_required` and the client retries the request with the answer. This replaces server-initiated prompts.
- Authorisation is OAuth-based. Dynamic Client Registration is deprecated in favour of Client ID Metadata Documents.

**SDK.** The official TypeScript SDK has moved to version 2, published as `@modelcontextprotocol/client` and `@modelcontextprotocol/server` (both 2.4.0). The version 1 package `@modelcontextprotocol/sdk` (1.32.2) still receives fixes. [`mcp-handler`](https://github.com/vercel-labs/mcp-handler) (2.3.1, 697 stars) hosts an MCP server from a Next.js route.

**Existing school-system servers.** All are third-party. No official vendor server was found.

| System | Server | Stars | Last push | Licence |
|---|---|---|---|---|
| Canvas | [vishalsachdev/canvas-mcp](https://github.com/vishalsachdev/canvas-mcp) | 321 | 2026-11-10 | MIT |
| Moodle | [Faixiang/Moodle-MCP](https://github.com/Faixiang/Moodle-MCP) | 205 | 2026-11-01 | MIT |
| Blackboard | [alanwtom/blackboard-mcp](https://github.com/alanwtom/blackboard-mcp) | 9 | 2026-11-03 | MIT |
| Infinite Campus | [chrischall/infinitecampus-mcp](https://github.com/chrischall/infinitecampus-mcp) | 5 | 2026-11-08 | MIT |
| Schoology | [riripatate/schoology-mcp](https://github.com/riripatate/schoology-mcp) | 3 | 2026-04-22 | MIT |
| Google Classroom | [adriasantacreu/google-classroom-mcp](https://github.com/adriasantacreu/google-classroom-mcp) | 2 | 2026-11-01 | MIT |
| PowerSchool | [thesupersupersigma/powerschoolMCP](https://github.com/thesupersupersigma/powerschoolMCP) | 0 | 2026-11-03 | GPL-3.0 |

Only the Canvas and Moodle servers have meaningful adoption. Several of the others work by signing in to the parent or student portal instead of using an official API, which makes them fragile. The realistic route for our school is whatever its IT department is willing to expose.

**What a school assignment looks like.** From the [Canvas API](https://canvas.instructure.com/doc/api/assignments.html) and [Google Classroom API](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork): an id, a course id, a title, an HTML description, a due date and time, points possible, submission types, and a link back to the source. Status such as "missing" or "late" is usually worked out from those fields, not stored.

**What this means for our design**

1. Every record carries `source`, `externalId`, `readOnly` and `lastSyncedAt` from the first version, even while the only source is `local`.
2. All data access goes through one interface, so a school adapter can be added without touching the screens.
3. School items are read-only. The student's own notes, estimates and "done" marks are stored beside them, so a sync never overwrites the student's work.
4. MCP calls run on the server, never in the browser.
5. The assistant's tools are written once as typed functions over our own data. The same definitions can later be published as VIVIT's own MCP server.
6. Because the protocol is stateless, every tool takes explicit ids and never relies on a session.

## 7. Privacy and safety

This section is a reading of public sources. It is not legal advice, and none of it is a claim about what the school is or is not allowed to do. Those decisions belong to the school.

**Sources**

- FERPA, the US law on student education records: [studentprivacy.ed.gov/ferpa](https://studentprivacy.ed.gov/ferpa).
- COPPA, the US law on collecting data from children under 13: [FTC guidance](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions).
- Anthropic's [guidelines for organisations serving minors](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors) (last updated 2026-03-16). Users **must** be told they are talking to an AI. Organisations **should** add safety features suited to their use (age checks, content moderation and filtering, monitoring and reporting, guidance for young users), comply with applicable child safety and privacy law, and say so publicly. Anthropic may audit.

**Design rules we adopt now**

- Data stays on the student's device until the school approves anything else.
- Grades and sensitive personal data never appear in any ranking.
- Rankings and anything public are opt-in. Private is the default.
- Social features ship with a report button and a moderation queue, or they do not ship.
- The assistant is always labelled as AI, and it asks before it changes anything.

**Questions only the school can answer**

- May a student app hold school data such as assignments and schedules, and under what agreement?
- Are any users under 13?
- Who moderates a student social space, and who handles reports?
- Is student use of an AI assistant permitted, and with what safeguards?

## 8. The seal

**Files.** Four single-colour versions of the seal, each 2048 x 2048 px with a transparent background. Colours sampled from the pixels:

| Version | Colour |
|---|---|
| Gold | `#E9B400` |
| Black | `#000000` |
| White | `#FFFFFF` |
| Green | `#108863` |

**Contrast** (WCAG 2 ratio; body text needs 4.5:1, the strictest level needs 7:1)

| Pair | Ratio | Result |
|---|---|---|
| Gold on black | 11.0 : 1 | Passes the strictest level. |
| Gold on our app background `#0a0a0a` | 10.4 : 1 | Passes the strictest level. |
| Black on gold | 11.0 : 1 | Passes. Gold buttons carry black text. |
| Gold on white | 1.9 : 1 | Fails. Gold cannot be used for text on white. |

This is why the interface is dark-first: gold on black is the strongest pairing the brand has. A light theme is possible later, with gold used only as a fill.

**Typeface.** The seal's lettering was compared against 18 typefaces ([comparison sheet](design/font-match.png)). It is an old-style serif in the Garamond family. The closest openly licensed match is **EB Garamond** (SIL Open Font License) at medium to semibold weight.

- Display face: EB Garamond, for the wordmark, view titles and large numbers.
- Interface face: Inter, for lists, labels and controls. A serif at 13 px in a dense list is hard to read, so the serif is kept for the places where it has room.

**Using the seal small.** The full seal has two rope borders and curved lettering. Below about 64 px it turns to noise. For the app icon and the sidebar we use the torch on its own, cropped from the seal, next to the word VIVIT. The full seal is kept for larger placements such as a sign-in or about screen.

## 9. Not independently verified

These came from the research passes and were not re-checked at the source. They are recorded so they get checked at the milestone where they matter.

- Habitica's exact XP formulas and how it processes streaks (read from its source by a research pass). Check at the Campus XP milestone.
- ts-fsrs version 6 card fields and API. Check before designing the flashcard tables.
- Hugging Face model file sizes and Inference Providers prices.
- Which tools each school-system MCP server exposes, and how each authenticates (taken from their READMEs).
- The body of the shadcn "Base UI as the Default" changelog entry (the title was confirmed). Check at scaffold.
- Whether Next.js 16.4 accepts TypeScript 7. An earlier project of ours had to pin TypeScript 6. Check at scaffold.
- FullCalendar version 7 premium plugin licensing.
- The summaries of FERPA and COPPA above are deliberately minimal. The linked pages are the source.
