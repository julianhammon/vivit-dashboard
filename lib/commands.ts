import type { LucideIcon } from "lucide-react";
import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  Dumbbell,
  Flag,
  Layers,
  ListPlus,
  Moon,
  PanelLeft,
  PanelRight,
  PiggyBank,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import type { GoalMeasure } from "@/lib/data/types";
import { VIEWS } from "@/lib/nav";
import type { CalendarView } from "@/lib/ui-store";

// Every action the app can take is a command: an id, a title, a description
// and a function. The command palette lists them today. The assistant will be
// handed this same list as its tools, which is how it gets to control
// everything the reader can. New features register commands here.

export type CommandContext = {
  go: (href: string) => void;
  ui: {
    toggleSide: () => void;
    toggleAssistant: () => void;
    resetLayout: () => void;
    openEditor: (options?: { id?: string | null; date?: string | null }) => void;
    setCalendarView: (view: CalendarView) => void;
    openHabit: (id?: string | null) => void;
    openGoal: (id?: string | null, options?: { measure?: GoalMeasure }) => void;
    showAssistant: () => void;
    /** Shows the assistant and asks it this. */
    askAssistant: (text: string) => void;
    openNotes: () => void;
    /** Reviews the flashcards that are due, from every deck. */
    openReview: () => void;
    /** Starts a focus session of this many minutes. */
    startFocus: (minutes: number) => void;
    /** Logs a night's sleep: last night unless told otherwise. */
    openSleep: () => void;
    /** The workout going now, or a way to start one. */
    openWorkout: () => void;
    openRoutine: () => void;
  };
};

export type CommandGroup = "Homework" | "Assistant" | "Level Up" | "Go to" | "Layout";

export type AppCommand = {
  id: string;
  group: CommandGroup;
  title: string;
  /** Plain-language description. Shown to people now, given to the assistant later. */
  description: string;
  keywords?: string[];
  icon: LucideIcon;
  shortcut?: string;
  run: (ctx: CommandContext) => void;
};

export const COMMAND_GROUPS: CommandGroup[] = ["Homework", "Assistant", "Level Up", "Go to", "Layout"];

export const COMMANDS: AppCommand[] = [
  {
    id: "assignment.add",
    group: "Homework",
    title: "Add assignment",
    description: "Add homework, a test or anything else that is due. Type it naturally, like “chem lab due friday 5pm”.",
    keywords: ["new", "create", "homework", "test", "quiz", "due"],
    icon: Plus,
    run: (ctx) => ctx.ui.openEditor(),
  },
  {
    id: "habit.add",
    group: "Homework",
    title: "Add a habit",
    description: "Start tracking something to do regularly, every day or on chosen days, with a streak and a strength score.",
    keywords: ["habit", "streak", "routine", "daily"],
    icon: Target,
    run: (ctx) => ctx.ui.openHabit(),
  },
  {
    id: "goal.add",
    group: "Homework",
    title: "Add a long-term goal",
    description: "Set a goal with a deadline: a number to reach, like books read, money to save, steps to tick off, or a lift.",
    keywords: ["goal", "target", "deadline", "milestone", "plan"],
    icon: Flag,
    run: (ctx) => ctx.ui.openGoal(null),
  },
  {
    id: "sleep.log",
    group: "Level Up",
    title: "Log sleep",
    description: "Log last night's sleep: when you went to bed and when you woke up. It is charted on Level Up.",
    keywords: ["sleep", "bed", "night", "woke", "rest", "level up"],
    icon: Moon,
    run: (ctx) => ctx.ui.openSleep(),
  },
  {
    id: "workout.start",
    group: "Level Up",
    title: "Start a workout",
    description: "Start a workout, empty or from a routine, and tick the sets off as you go, with a rest timer between them.",
    keywords: ["workout", "gym", "lift", "exercise", "train", "sets", "reps"],
    icon: Dumbbell,
    run: (ctx) => ctx.ui.openWorkout(),
  },
  {
    id: "routine.add",
    group: "Level Up",
    title: "New workout routine",
    description: "Save a workout you do again and again, like “Push day”, to start it in one tap.",
    keywords: ["routine", "workout", "plan", "gym", "template"],
    icon: ListPlus,
    run: (ctx) => ctx.ui.openRoutine(),
  },
  {
    id: "goal.saving",
    group: "Level Up",
    title: "Add a savings goal",
    description: "Save up for something: set the amount, add to it as you go, and see it climb on a chart.",
    keywords: ["save", "savings", "money", "budget", "goal"],
    icon: PiggyBank,
    run: (ctx) => ctx.ui.openGoal(null, { measure: "money" }),
  },
  {
    id: "assistant.plan",
    group: "Assistant",
    title: "Plan my evening",
    description: "Ask the AI assistant for an order of work for the rest of the day, with rough times, from what is due.",
    keywords: ["plan", "evening", "tonight", "today", "schedule", "order", "ai", "assistant"],
    icon: CalendarClock,
    run: (ctx) => ctx.ui.askAssistant("Plan my evening."),
  },
  {
    id: "study.notes",
    group: "Assistant",
    title: "Make flashcards from notes",
    description: "Paste notes or take a photo of a page, and the AI writes flashcards to check before keeping them.",
    keywords: ["flashcards", "cards", "notes", "study", "quiz", "photo", "ai"],
    icon: Layers,
    run: (ctx) => ctx.ui.openNotes(),
  },
  {
    id: "study.review",
    group: "Assistant",
    title: "Review flashcards",
    description: "Review the flashcards that are due. Spaced repetition brings each card back just before you would forget it.",
    keywords: ["review", "flashcards", "cards", "study", "spaced repetition", "due"],
    icon: Repeat,
    run: (ctx) => ctx.ui.openReview(),
  },
  {
    id: "focus.start",
    group: "Assistant",
    title: "Start a 25-minute focus",
    description: "Start the focus timer: 25 minutes of work, then a 5-minute break.",
    keywords: ["focus", "timer", "pomodoro", "study", "concentrate", "work"],
    icon: Timer,
    run: (ctx) => ctx.ui.startFocus(25),
  },
  {
    id: "assistant.open",
    group: "Assistant",
    title: "Open the assistant",
    description: "Show the AI assistant, to ask about your work or to add something by describing it.",
    keywords: ["assistant", "ai", "chat", "help", "ask", "claude"],
    icon: Sparkles,
    run: (ctx) => ctx.ui.showAssistant(),
  },
  {
    id: "calendar.month",
    group: "Homework",
    title: "Calendar by month",
    description: "Open the calendar on a month view: everything due, day by day, with tests marked.",
    keywords: ["calendar", "month", "schedule", "dates"],
    icon: CalendarDays,
    run: (ctx) => {
      ctx.ui.setCalendarView("month");
      ctx.go("/calendar");
    },
  },
  {
    id: "calendar.week",
    group: "Homework",
    title: "Calendar by week",
    description: "Open the calendar on a week view: each day's work and how many minutes it adds up to.",
    keywords: ["calendar", "week", "plan", "schedule"],
    icon: CalendarRange,
    run: (ctx) => {
      ctx.ui.setCalendarView("week");
      ctx.go("/calendar");
    },
  },
  ...VIEWS.map(
    (view): AppCommand => ({
      id: `go.${view.id}`,
      group: "Go to",
      title: view.title,
      description: view.summary,
      icon: view.icon,
      run: (ctx) => ctx.go(view.href),
    }),
  ),
  {
    id: "layout.toggle-sidebar",
    group: "Layout",
    title: "Toggle sidebar",
    description: "Show or hide the navigation sidebar.",
    keywords: ["navigation", "menu", "panel"],
    icon: PanelLeft,
    shortcut: "Ctrl B",
    run: (ctx) => ctx.ui.toggleSide(),
  },
  {
    id: "layout.toggle-assistant",
    group: "Layout",
    title: "Toggle assistant",
    description: "Show or hide the assistant panel.",
    keywords: ["ai", "chat", "panel"],
    icon: PanelRight,
    shortcut: "Ctrl J",
    run: (ctx) => ctx.ui.toggleAssistant(),
  },
  {
    id: "layout.reset",
    group: "Layout",
    title: "Reset layout",
    description: "Put the panels and tabs back to how they started.",
    keywords: ["default", "restore"],
    icon: RotateCcw,
    run: (ctx) => ctx.ui.resetLayout(),
  },
];
