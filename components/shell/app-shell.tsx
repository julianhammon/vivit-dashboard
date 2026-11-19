"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { AssignmentEditor } from "@/components/homework/assignment-editor";
import { GoalEditor } from "@/components/goals/goal-editor";
import { HabitEditor } from "@/components/habits/habit-editor";
import { SleepDialog } from "@/components/level-up/sleep-dialog";
import { AssistantContent } from "@/components/shell/assistant";
import { SetupGate } from "@/components/shell/setup-gate";
import { CommandPalette } from "@/components/shell/command-palette";
import { InstallHint } from "@/components/shell/install-hint";
import { MobileHeader } from "@/components/shell/mobile-header";
import { MobileNav } from "@/components/shell/mobile-nav";
import { ResizeHandle } from "@/components/shell/resize-handle";
import { Ribbon } from "@/components/shell/ribbon";
import { SidebarContent } from "@/components/shell/sidebar";
import { StatusBar } from "@/components/shell/status-bar";
import { TabBar } from "@/components/shell/tab-bar";
import { DeckPanel } from "@/components/study/deck-panel";
import { NotesDialog } from "@/components/study/notes-dialog";
import { QuizSession } from "@/components/study/quiz-session";
import { ReviewSession } from "@/components/study/review-session";
import { RoutineEditor } from "@/components/workouts/routine-editor";
import { WorkoutPanel } from "@/components/workouts/workout-panel";
import { XpNews } from "@/components/xp/xp-news";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { viewForPath } from "@/lib/nav";
import { ASST, BREAKPOINT, SIDE } from "@/lib/ui-constants";
import { applyLayoutToDom, useUI } from "@/lib/ui-store";

/**
 * The frame around every view. The grid itself is CSS (see .shell in
 * globals.css); this component fills its areas and handles the behaviour:
 * drawers on narrow screens, keyboard shortcuts, and keeping tabs in step
 * with the route.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const viewId = viewForPath(pathname)?.id;

  const drawer = useUI((s) => s.drawer);
  const closeDrawer = useUI((s) => s.closeDrawer);
  const toggleAssistant = useUI((s) => s.toggleAssistant);
  const sideW = useUI((s) => s.sideW);
  const asstW = useUI((s) => s.asstW);
  const setSideW = useUI((s) => s.setSideW);
  const setAsstW = useUI((s) => s.setAsstW);

  // The inline script in <head> applies the saved layout before first paint.
  // React's dev-mode remount clears attributes it does not own, so put them back.
  useLayoutEffect(() => {
    applyLayoutToDom(useUI.getState());
  }, []);

  // Arriving at a view opens its tab and puts away any drawer.
  useEffect(() => {
    const ui = useUI.getState();
    if (viewId) ui.openTab(viewId);
    ui.closeDrawer();
  }, [viewId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      const ui = useUI.getState();

      if (key === "k") {
        event.preventDefault();
        ui.setPalette(!ui.paletteOpen);
        return;
      }

      // Leave B and J alone while typing: they mean something in a text field.
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;

      if (key === "b") {
        event.preventDefault();
        ui.toggleSide();
      } else if (key === "j") {
        event.preventDefault();
        ui.toggleAssistant();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // The service worker lets the installed app open with no connection. Only in a
  // production build: in development it would serve stale pages.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);

  // A drawer is redundant once the window is wide enough to dock its panel.
  useEffect(() => {
    const laptop = window.matchMedia(`(min-width: ${BREAKPOINT.lg}px)`);
    const desktop = window.matchMedia(`(min-width: ${BREAKPOINT.xl}px)`);
    function sync() {
      const ui = useUI.getState();
      if ((laptop.matches && ui.drawer === "nav") || (desktop.matches && ui.drawer === "assistant")) ui.closeDrawer();
    }
    laptop.addEventListener("change", sync);
    desktop.addEventListener("change", sync);
    return () => {
      laptop.removeEventListener("change", sync);
      desktop.removeEventListener("change", sync);
    };
  }, []);

  const onDrawerChange = (open: boolean) => {
    if (!open) closeDrawer();
  };

  return (
    <div className="shell">
      <Ribbon />

      <aside aria-label="Sidebar" className="area-side relative min-h-0 flex-col border-r border-line bg-side">
        <SidebarContent />
        <ResizeHandle edge="right" value={sideW} min={SIDE.min} max={SIDE.max} onChange={setSideW} label="Resize sidebar" />
      </aside>

      <div className="area-work flex min-h-0 min-w-0 flex-col bg-main">
        <MobileHeader />
        <TabBar />
        <InstallHint />
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>

      <aside aria-label="Assistant" className="area-asst relative min-h-0 flex-col border-l border-line bg-side">
        <AssistantContent onClose={toggleAssistant} />
        <ResizeHandle edge="left" value={asstW} min={ASST.min} max={ASST.max} onChange={setAsstW} label="Resize assistant" />
      </aside>

      <StatusBar />
      <MobileNav />

      <Sheet open={drawer === "nav"} onOpenChange={onDrawerChange}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="gap-0 border-line bg-side p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] data-[side=left]:w-[86vw] data-[side=left]:max-w-[320px] data-[side=left]:sm:max-w-[320px]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Views, hubs, courses and the month.</SheetDescription>
          </SheetHeader>
          <SidebarContent roomy onNavigate={closeDrawer} />
        </SheetContent>
      </Sheet>

      <Sheet open={drawer === "assistant"} onOpenChange={onDrawerChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="gap-0 border-line bg-side p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] data-[side=right]:w-full data-[side=right]:sm:max-w-[400px]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Assistant</SheetTitle>
            <SheetDescription>Ask the AI assistant about your work, or ask it to add something. Changes wait for your Confirm.</SheetDescription>
          </SheetHeader>
          <AssistantContent roomy onClose={closeDrawer} />
        </SheetContent>
      </Sheet>

      <CommandPalette />
      <AssignmentEditor />
      <HabitEditor />
      <GoalEditor />
      <NotesDialog />
      <DeckPanel />
      <QuizSession />
      <ReviewSession />
      <WorkoutPanel />
      <RoutineEditor />
      <SleepDialog />
      <XpNews />
      <SetupGate />
    </div>
  );
}
