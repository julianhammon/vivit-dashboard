"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PanelRight, Plus, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { viewById, viewForPath, type ViewId } from "@/lib/nav";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const iconButton =
  "grid size-7 place-items-center rounded-sm text-ink-3 outline-none pointer-coarse:size-10 transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60";

/** Open views as tabs across the top of the workspace. Tablet and up. */
export function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const tabs = useUI((s) => s.tabs);
  const closeTab = useUI((s) => s.closeTab);
  const setPalette = useUI((s) => s.setPalette);
  const toggleAssistant = useUI((s) => s.toggleAssistant);

  const current = viewForPath(pathname);
  const shown = current && !tabs.includes(current.id) ? [...tabs, current.id] : tabs;

  function close(id: ViewId) {
    if (current?.id === id) {
      const index = shown.indexOf(id);
      const neighbour = shown[index - 1] ?? shown[index + 1] ?? "today";
      router.push(viewById(neighbour).href);
    }
    closeTab(id);
  }

  return (
    <div className="hidden h-10 shrink-0 items-stretch border-b border-line bg-side pl-2.5 md:flex pointer-coarse:h-12">
      <div role="tablist" aria-label="Open views" className="no-scrollbar flex min-w-0 items-stretch overflow-x-auto">
        {shown.map((id, index) => {
          const view = viewById(id);
          const active = current?.id === id;
          return (
            <div
              key={id}
              className={cn(
                "group relative flex shrink-0 items-center border-r border-line text-[12.5px] pointer-coarse:text-[14px]",
                index === 0 && "border-l",
                active
                  ? "bg-main text-ink before:absolute before:inset-x-[-1px] before:top-0 before:h-0.5 before:bg-gold after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-main"
                  : "text-ink-3 hover:text-ink-2",
              )}
            >
              <Link
                href={view.href}
                role="tab"
                aria-selected={active}
                className="flex h-full items-center gap-2 py-0 pr-1.5 pl-3.5 outline-none focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-inset"
              >
                <view.icon className="size-[15px]" strokeWidth={1.7} />
                <span className="whitespace-nowrap">{view.title}</span>
              </Link>
              <button
                type="button"
                onClick={() => close(id)}
                aria-label={`Close ${view.title}`}
                className="mr-1.5 grid size-5 place-items-center rounded-sm text-ink-4 pointer-coarse:size-8 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60"
              >
                <X className="size-3" strokeWidth={2} />
              </button>
            </div>
          );
        })}
      </div>

      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={() => setPalette(true)}
              aria-label="Open a view"
              className={cn(iconButton, "mx-1.5 self-center")}
            />
          }
        >
          <Plus className="size-[15px]" strokeWidth={1.7} />
        </TooltipTrigger>
        <TooltipContent side="bottom">Open a view</TooltipContent>
      </Tooltip>

      <span className="flex-1" />

      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={toggleAssistant}
              aria-label="Toggle assistant"
              className={cn(iconButton, "mr-3 self-center")}
            />
          }
        >
          <PanelRight className="size-[15px]" strokeWidth={1.7} />
        </TooltipTrigger>
        <TooltipContent side="bottom">Toggle assistant</TooltipContent>
      </Tooltip>
    </div>
  );
}
