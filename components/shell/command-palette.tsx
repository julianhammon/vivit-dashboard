"use client";

import { useRouter } from "next/navigation";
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
import { COMMANDS, COMMAND_GROUPS, type AppCommand } from "@/lib/commands";
import { useUI } from "@/lib/ui-store";

/** Ctrl K from anywhere: jump to a view or run a command. */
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

  function run(command: AppCommand) {
    setPalette(false);
    command.run({
      go: (href) => router.push(href),
      ui: { toggleSide, toggleAssistant, resetLayout, openEditor, setCalendarView, openHabit, openGoal },
    });
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => setPalette(next)}
      title="Search"
      description="Jump to a view or run a command."
      className="sm:max-w-lg"
    >
      <Command>
        <CommandInput placeholder="Search or jump to" />
        <CommandList>
          <CommandEmpty>Nothing matches.</CommandEmpty>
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
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
