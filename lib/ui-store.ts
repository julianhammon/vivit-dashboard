"use client";

import { create } from "zustand";
import type { GoalMeasure } from "@/lib/data/types";
import { isViewId, type ViewId } from "@/lib/nav";
import { ASST, BREAKPOINT, SIDE, UI_STORAGE_KEY, clamp } from "@/lib/ui-constants";

// Interface state: which panels are open, how wide they are, which tabs are
// open. Saved on this device only. App data does not live here.

export type Drawer = "none" | "nav" | "assistant";

type Persisted = {
  /** Docked sidebar (laptop and up). */
  sideOpen: boolean;
  /** Docked assistant (desktop). */
  asstOpen: boolean;
  sideW: number;
  asstW: number;
  tabs: ViewId[];
  /** The calendar's last view on this device. */
  calendarView: CalendarView;
};

export type CalendarView = "month" | "week";

/**
 * The add/edit assignment panel. `id` null means a new assignment; `date`
 * pre-fills its due date. `nonce` changes on every open, so the form starts
 * fresh each time while staying on screen during the closing animation.
 */
export type EditorState = { open: boolean; id: string | null; date: string | null; nonce: number };

/** A small panel: the habit editor or the goal editor (`id` null adds one). */
export type PanelState = { open: boolean; nonce: number; id: string | null };

/** Flashcards from notes: what they are for, when started from a test. */
export type NotesState = { open: boolean; nonce: number; topic: string | null; assignmentId: string | null };

type UIState = Persisted & {
  /** Slide-over panel shown on screens too narrow to dock it. */
  drawer: Drawer;
  paletteOpen: boolean;
  editor: EditorState;
  habit: PanelState;
  /** The goal editor; a new goal can start on a measure, like money for a savings goal. */
  goal: PanelState & { measure: GoalMeasure | null };
  /** Flashcards from notes. */
  notes: NotesState;
  /** One deck's cards (`id` is the deck). */
  deck: PanelState;
  /** A multiple-choice quiz on one deck (`id` is the deck). */
  quiz: PanelState;
  /** Reviewing the cards that are due: one deck's (`id`), or every deck's (`id` null). */
  review: PanelState;
  /** A workout (`id`), or with `id` null the one going now, or a way to start one. */
  workout: PanelState;
  /** A routine (`id` null makes one), optionally copied from a finished workout. */
  routine: PanelState & { fromWorkout: string | null };
  /** Logging a night's sleep: `id` is the night ("2026-11-17"), or null for last night. */
  sleep: PanelState;

  openEditor: (options?: { id?: string | null; date?: string | null }) => void;
  closeEditor: () => void;
  openHabit: (id?: string | null) => void;
  closeHabit: () => void;
  openGoal: (id?: string | null, options?: { measure?: GoalMeasure }) => void;
  closeGoal: () => void;
  openNotes: (options?: { topic?: string | null; assignmentId?: string | null }) => void;
  closeNotes: () => void;
  openDeck: (id: string) => void;
  closeDeck: () => void;
  openQuiz: (id: string) => void;
  closeQuiz: () => void;
  openReview: (id?: string | null) => void;
  closeReview: () => void;
  openWorkout: (id?: string | null) => void;
  closeWorkout: () => void;
  openRoutine: (options?: { id?: string | null; fromWorkout?: string | null }) => void;
  closeRoutine: () => void;
  openSleep: (night?: string | null) => void;
  closeSleep: () => void;
  /** Shows the assistant: docked on a wide screen, as a drawer otherwise. */
  showAssistant: () => void;

  toggleSide: () => void;
  toggleAssistant: () => void;
  openDrawer: (drawer: Exclude<Drawer, "none">) => void;
  closeDrawer: () => void;
  setPalette: (open: boolean) => void;
  setSideW: (px: number) => void;
  setAsstW: (px: number) => void;
  openTab: (id: ViewId) => void;
  closeTab: (id: ViewId) => void;
  resetLayout: () => void;
  setCalendarView: (view: CalendarView) => void;
};

export const DEFAULT_TABS: ViewId[] = ["today", "homework", "calendar"];

const DEFAULTS: Persisted = {
  sideOpen: true,
  asstOpen: true,
  sideW: SIDE.initial,
  asstW: ASST.initial,
  tabs: DEFAULT_TABS,
  calendarView: "month",
};

function atLeast(px: number): boolean {
  return typeof window !== "undefined" && window.matchMedia(`(min-width: ${px}px)`).matches;
}

export const useUI = create<UIState>()((set) => ({
  ...DEFAULTS,
  drawer: "none",
  paletteOpen: false,
  editor: { open: false, id: null, date: null, nonce: 0 },
  habit: { open: false, nonce: 0, id: null },
  goal: { open: false, nonce: 0, id: null, measure: null },
  notes: { open: false, nonce: 0, topic: null, assignmentId: null },
  deck: { open: false, nonce: 0, id: null },
  quiz: { open: false, nonce: 0, id: null },
  review: { open: false, nonce: 0, id: null },
  workout: { open: false, nonce: 0, id: null },
  routine: { open: false, nonce: 0, id: null, fromWorkout: null },
  sleep: { open: false, nonce: 0, id: null },

  openEditor: (options) =>
    set((s) => ({
      editor: { open: true, id: options?.id ?? null, date: options?.date ?? null, nonce: s.editor.nonce + 1 },
      drawer: "none",
      paletteOpen: false,
    })),
  closeEditor: () => set((s) => ({ editor: { ...s.editor, open: false } })),
  openHabit: (id) => set((s) => ({ habit: { open: true, nonce: s.habit.nonce + 1, id: id ?? null }, drawer: "none", paletteOpen: false })),
  closeHabit: () => set((s) => ({ habit: { ...s.habit, open: false } })),
  openGoal: (id, options) =>
    set((s) => ({ goal: { open: true, nonce: s.goal.nonce + 1, id: id ?? null, measure: options?.measure ?? null }, drawer: "none", paletteOpen: false })),
  closeGoal: () => set((s) => ({ goal: { ...s.goal, open: false } })),
  openNotes: (options) =>
    set((s) => ({
      notes: { open: true, nonce: s.notes.nonce + 1, topic: options?.topic ?? null, assignmentId: options?.assignmentId ?? null },
      drawer: "none",
      paletteOpen: false,
    })),
  closeNotes: () => set((s) => ({ notes: { ...s.notes, open: false } })),
  openDeck: (id) => set((s) => ({ deck: { open: true, nonce: s.deck.nonce + 1, id }, drawer: "none", paletteOpen: false })),
  closeDeck: () => set((s) => ({ deck: { ...s.deck, open: false } })),
  openQuiz: (id) => set((s) => ({ quiz: { open: true, nonce: s.quiz.nonce + 1, id }, deck: { ...s.deck, open: false }, drawer: "none", paletteOpen: false })),
  closeQuiz: () => set((s) => ({ quiz: { ...s.quiz, open: false } })),
  openReview: (id) =>
    set((s) => ({ review: { open: true, nonce: s.review.nonce + 1, id: id ?? null }, deck: { ...s.deck, open: false }, drawer: "none", paletteOpen: false })),
  closeReview: () => set((s) => ({ review: { ...s.review, open: false } })),
  openWorkout: (id) => set((s) => ({ workout: { open: true, nonce: s.workout.nonce + 1, id: id ?? null }, drawer: "none", paletteOpen: false })),
  closeWorkout: () => set((s) => ({ workout: { ...s.workout, open: false } })),
  openRoutine: (options) =>
    set((s) => ({ routine: { open: true, nonce: s.routine.nonce + 1, id: options?.id ?? null, fromWorkout: options?.fromWorkout ?? null }, drawer: "none", paletteOpen: false })),
  closeRoutine: () => set((s) => ({ routine: { ...s.routine, open: false } })),
  openSleep: (night) => set((s) => ({ sleep: { open: true, nonce: s.sleep.nonce + 1, id: night ?? null }, drawer: "none", paletteOpen: false })),
  closeSleep: () => set((s) => ({ sleep: { ...s.sleep, open: false } })),
  showAssistant: () => set(() => (atLeast(BREAKPOINT.xl) ? { asstOpen: true, paletteOpen: false } : { drawer: "assistant", paletteOpen: false })),

  // The same control docks or undocks the panel on a wide screen and opens it
  // as a drawer on a narrow one.
  toggleSide: () =>
    set((s) =>
      atLeast(BREAKPOINT.lg)
        ? { sideOpen: !s.sideOpen }
        : { drawer: s.drawer === "nav" ? "none" : "nav" },
    ),
  toggleAssistant: () =>
    set((s) =>
      atLeast(BREAKPOINT.xl)
        ? { asstOpen: !s.asstOpen }
        : { drawer: s.drawer === "assistant" ? "none" : "assistant" },
    ),
  openDrawer: (drawer) => set({ drawer }),
  closeDrawer: () => set({ drawer: "none" }),
  setPalette: (paletteOpen) => set({ paletteOpen }),
  setSideW: (px) => set({ sideW: clamp(Math.round(px), SIDE.min, SIDE.max) }),
  setAsstW: (px) => set({ asstW: clamp(Math.round(px), ASST.min, ASST.max) }),
  openTab: (id) => set((s) => (s.tabs.includes(id) ? s : { tabs: [...s.tabs, id] })),
  closeTab: (id) =>
    set((s) => {
      const tabs = s.tabs.filter((t) => t !== id);
      return { tabs: tabs.length ? tabs : ["today"] };
    }),
  // Resetting the layout keeps the calendar on the view last chosen.
  resetLayout: () => set((s) => ({ ...DEFAULTS, calendarView: s.calendarView })),
  setCalendarView: (calendarView) => set({ calendarView }),
}));

function readPersisted(): Partial<Persisted> {
  try {
    const raw = window.localStorage.getItem(UI_STORAGE_KEY);
    if (!raw) return {};
    const saved = JSON.parse(raw) as Record<string, unknown>;
    const out: Partial<Persisted> = {};
    if (typeof saved.sideOpen === "boolean") out.sideOpen = saved.sideOpen;
    if (typeof saved.asstOpen === "boolean") out.asstOpen = saved.asstOpen;
    if (typeof saved.sideW === "number") out.sideW = clamp(saved.sideW, SIDE.min, SIDE.max);
    if (typeof saved.asstW === "number") out.asstW = clamp(saved.asstW, ASST.min, ASST.max);
    if (Array.isArray(saved.tabs)) {
      const tabs = saved.tabs.filter(isViewId);
      if (tabs.length) out.tabs = tabs;
    }
    if (saved.calendarView === "month" || saved.calendarView === "week") out.calendarView = saved.calendarView;
    return out;
  } catch {
    return {};
  }
}

function persisted(s: UIState): Persisted {
  return { sideOpen: s.sideOpen, asstOpen: s.asstOpen, sideW: s.sideW, asstW: s.asstW, tabs: s.tabs, calendarView: s.calendarView };
}

/** Mirrors the layout onto <html>, where the shell's CSS reads it. */
export function applyLayoutToDom(s: Pick<Persisted, "sideOpen" | "asstOpen" | "sideW" | "asstW">): void {
  const root = document.documentElement;
  root.setAttribute("data-side", s.sideOpen ? "open" : "closed");
  root.setAttribute("data-asst", s.asstOpen ? "open" : "closed");
  root.style.setProperty("--side-w", `${s.sideW}px`);
  root.style.setProperty("--asst-w", `${s.asstW}px`);
}

// Load the saved layout as soon as this module runs in the browser. The store's
// initial state stays at the defaults, which is what React hydrates against, so
// server and client markup agree and the saved values apply right after.
if (typeof window !== "undefined") {
  useUI.setState(readPersisted());

  let saveTimer: number | undefined;
  useUI.subscribe((s) => {
    applyLayoutToDom(s);
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(persisted(s)));
      } catch {
        // Storage can be unavailable (private mode, quota). The layout still works for the session.
      }
    }, 200);
  });
}
