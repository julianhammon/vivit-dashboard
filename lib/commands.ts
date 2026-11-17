import type { LucideIcon } from "lucide-react";
import { PanelLeft, PanelRight, Plus, RotateCcw } from "lucide-react";
import { VIEWS } from "@/lib/nav";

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
  };
};

export type CommandGroup = "Homework" | "Go to" | "Layout";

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

export const COMMAND_GROUPS: CommandGroup[] = ["Homework", "Go to", "Layout"];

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
