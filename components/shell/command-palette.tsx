"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { toast } from "sonner";
import { useAssistant } from "@/lib/assistant/store";
import { useStartFocus } from "@/lib/data/study";
import { COMMANDS, COMMAND_GROUPS, type AppCommand } from "@/lib/commands";
import { useUI } from "@/lib/ui-store";

/** Ctrl K from anywhere: jump to a view, run a command, or ask the assistant. */
export function CommandPalette() {
  const router = useRouter();
  const open = useUI((s) => s.paletteOpen);
  const setPalette = useUI((s) => s.setPalette);
  const toggleSide = useUI((s) => s.toggleSide);
  const toggleAssistant = useUI((s) => s.toggleAssistant);
  const resetLayout = useUI((s) => s.resetLayout);
  const openEditor = useUI((s) => s.openEditor);
  const setCalendarView = useUI((s) => s.setCalendarView);
  const openHabit = useUI((s) => s.openHabit);
  const openGoal = useUI((s) => s.openGoal);
  const showAssistant = useUI((s) => s.showAssistant);
  const openNotes = useUI((s) => s.openNotes);
  const openReview = useUI((s) => s.openReview);
  const openSleep = useUI((s) => s.openSleep);
  const openWorkout = useUI((s) => s.openWorkout);
  const openRoutine = useUI((s) => s.openRoutine);
  const focus = useStartFocus();
  const startFocus = (minutes: number) =>
    focus.mutate(
      { id: crypto.randomUUID(), kind: "focus", minutes, label: null, assignment_id: null, deck_id: null, at: new Date() },
      { onSuccess: () => toast(`Focus started: ${minutes} minutes`) },
    );
  const askAssistant = (text: string) => {
    showAssistant();
    useAssistant.getState().ask({ text });
  };
  const [query, setQuery] = useState("");
  const question = query.trim();

  function close() {
    setPalette(false);
    setQuery("");
  }

  function run(command: AppCommand) {
    close();
    command.run({
      go: (href) => router.push(href),
      ui: {
        toggleSide,
        toggleAssistant,
        resetLayout,
        openEditor,
        setCalendarView,
        openHabit,
        openGoal,
        showAssistant,
        askAssistant,
        openNotes,
        openReview: () => openReview(null),
        startFocus,
        openSleep: () => openSleep(null),
        openWorkout: () => openWorkout(null),
        openRoutine: () => openRoutine(),
      },
    });
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => (next ? setPalette(true) : close())}
      title="Search"
      description="Jump to a view, run a command, or ask the assistant."
      className="sm:max-w-lg"
    >
      <Command>
        <CommandInput aria-label="Search, jump to, or ask" placeholder="Search, jump to, or ask" value={query} onValueChange={setQuery} />
        <CommandList>
          {question.length < 3 && <CommandEmpty>Nothing matches.</CommandEmpty>}
          {COMMAND_GROUPS.map((group) => (
            <CommandGroup key={group} heading={group}>
              {COMMANDS.filter((c) => c.group === group).map((command) => (
                <CommandItem
                  key={command.id}
                  value={[command.title, ...(command.keywords ?? [])].join(" ")}
                  onSelect={() => run(command)}
                  className="min-h-10 md:min-h-0"
                >
                  <command.icon />
                  <span>{command.title}</span>
                  {command.shortcut && <CommandShortcut className="hidden md:inline">{command.shortcut}</CommandShortcut>}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
          {question.length >= 3 && (
            // Always offered, after anything that matches, so a question can go straight to the assistant.
            <CommandGroup heading="Ask the assistant" forceMount>
              <CommandItem
                forceMount
                value={`ask the assistant ${question}`}
                onSelect={() => {
                  close();
                  askAssistant(question);
                }}
                className="min-h-10 md:min-h-0"
              >
                <Sparkles />
                <span className="truncate">Ask: “{question}”</span>
              </CommandItem>
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
