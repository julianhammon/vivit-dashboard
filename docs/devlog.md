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
