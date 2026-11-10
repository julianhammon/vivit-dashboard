# VIVIT Dashboard

A student life dashboard for Centennial Academy: school, homework, fitness and personal goals in one place, with AI study help built in.

**Status:** Milestone 0, research and plan (2026-11-10). There is no application code yet. The first build milestone starts once the plan is signed off.

![App shell concept](docs/design/app-shell-mockup.png)

*Concept mockup of the app shell with sample data. See [docs/plan.md](docs/plan.md) for how it gets built.*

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

## Documents

| File | What is in it |
|---|---|
| [docs/research.md](docs/research.md) | What was studied (Obsidian, GitHub, Hugging Face, MCP, privacy, the seal) and what we take from each. |
| [docs/plan.md](docs/plan.md) | Design direction, architecture, data model, milestones and open questions. |
| [docs/devlog.md](docs/devlog.md) | Dated log of each working session: what was done, what was decided and why. |
| [docs/design/](docs/design/) | Design artefacts: app shell mockup (HTML and PNG) and the typeface comparison sheet. |
| [docs/brand/](docs/brand/) | The seal in gold, black, white and green, plus the torch cropped from it. |

## How progress is recorded

- One milestone per branch and pull request, with screenshots and test output in the description.
- A tagged release at the end of every milestone (`v0.1.0`, `v0.2.0`, and so on).
- A devlog entry for every working session.
- Changes of scope are made as commits to `docs/plan.md`, so the history shows how the plan moved.
