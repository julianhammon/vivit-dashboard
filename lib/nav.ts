import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CalendarDays,
  Dumbbell,
  House,
  SlidersHorizontal,
  SquareCheckBig,
  Target,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";

// The map of the app. The ribbon, sidebar, tabs, bottom bar and command
// palette are all drawn from this one list, so adding a view here adds it
// everywhere.

export type HubId = "life" | "study" | "level-up" | "xp" | "social" | "system";

export type ViewId =
  | "today"
  | "homework"
  | "calendar"
  | "habits"
  | "study"
  | "level-up"
  | "workouts"
  | "xp"
  | "social"
  | "settings";

export type Hub = {
  id: HubId;
  title: string;
  icon: LucideIcon;
  home: ViewId;
};

export type View = {
  id: ViewId;
  title: string;
  href: string;
  hub: HubId;
  icon: LucideIcon;
  /** One line on what the view is for. Shown in the palette and on placeholder screens. */
  summary: string;
};

export const HUBS: Hub[] = [
  { id: "life", title: "Life Hub", icon: House, home: "today" },
  { id: "study", title: "Study Arena", icon: BookOpen, home: "study" },
  { id: "level-up", title: "Level Up", icon: TrendingUp, home: "level-up" },
  { id: "xp", title: "Campus XP", icon: Trophy, home: "xp" },
  { id: "social", title: "Campus Social", icon: Users, home: "social" },
];

export const VIEWS: View[] = [
  {
    id: "today",
    title: "Today",
    href: "/",
    hub: "life",
    icon: House,
    summary: "What needs you now, and the week ahead.",
  },
  {
    id: "homework",
    title: "Homework",
    href: "/homework",
    hub: "life",
    icon: SquareCheckBig,
    summary: "Every assignment, by due date or by course.",
  },
  {
    id: "calendar",
    title: "Calendar",
    href: "/calendar",
    hub: "life",
    icon: CalendarDays,
    summary: "Assignments and tests on a month and week view.",
  },
  {
    id: "habits",
    title: "Habits and goals",
    href: "/habits",
    hub: "life",
    icon: Target,
    summary: "Daily habits, streaks and longer goals.",
  },
  {
    id: "study",
    title: "Study Arena",
    href: "/study",
    hub: "study",
    icon: BookOpen,
    summary: "Flashcards, quizzes, focus sessions and test countdowns.",
  },
  {
    id: "level-up",
    title: "Level Up",
    href: "/level-up",
    hub: "level-up",
    icon: TrendingUp,
    summary: "Sleep, workouts, habit history and savings, in charts only you see.",
  },
  {
    id: "workouts",
    title: "Workouts",
    href: "/workouts",
    hub: "level-up",
    icon: Dumbbell,
    summary: "Routines, sets and reps, rest between sets, and your best lifts.",
  },
  {
    id: "xp",
    title: "Campus XP",
    href: "/xp",
    hub: "xp",
    icon: Trophy,
    summary: "XP, levels and badges for the work you put in.",
  },
  {
    id: "social",
    title: "Campus Social",
    href: "/social",
    hub: "social",
    icon: Users,
    summary: "Polls, announcements, events and groups.",
  },
  {
    id: "settings",
    title: "Settings",
    href: "/settings",
    hub: "system",
    icon: SlidersHorizontal,
    summary: "Install on your phone, layout and app details.",
  },
];

export const VIEW_IDS: ViewId[] = VIEWS.map((v) => v.id);

const byId = new Map(VIEWS.map((v) => [v.id, v]));

export function viewById(id: ViewId): View {
  return byId.get(id) as View;
}

export function isViewId(value: unknown): value is ViewId {
  return typeof value === "string" && byId.has(value as ViewId);
}

/** The view a pathname belongs to. Nested paths resolve to their top-level view. */
export function viewForPath(pathname: string): View | undefined {
  if (pathname === "/") return byId.get("today");
  return VIEWS.find((v) => v.href !== "/" && (pathname === v.href || pathname.startsWith(`${v.href}/`)));
}

export function hubById(id: HubId): Hub | undefined {
  return HUBS.find((h) => h.id === id);
}

export function viewsInHub(id: HubId): View[] {
  return VIEWS.filter((v) => v.hub === id);
}
