"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HUBS, viewById, viewForPath } from "@/lib/nav";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const button =
  "relative grid size-[34px] place-items-center rounded-sm pointer-coarse:size-11 text-ink-3 outline-none transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60";

const activeButton =
  "bg-gold-soft text-gold hover:bg-gold-soft hover:text-gold before:absolute before:top-2 before:bottom-2 before:-left-[7px] before:w-0.5 before:rounded-full before:bg-gold";

/** The strip of icons down the left edge: one per hub. Tablet and up. */
export function Ribbon() {
  const pathname = usePathname();
  const toggleSide = useUI((s) => s.toggleSide);
  const current = viewForPath(pathname);
  const settings = viewById("settings");

  return (
    <nav aria-label="Hubs" className="area-ribbon flex-col items-center gap-0.5 border-r border-line bg-ribbon pt-[5px] pb-2">
      <Tooltip>
        <TooltipTrigger render={<button type="button" onClick={toggleSide} aria-label="Toggle sidebar" className={button} />}>
          <PanelLeft className="size-[18px]" strokeWidth={1.7} />
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          Toggle sidebar
        </TooltipContent>
      </Tooltip>

      <span className="my-[7px] h-px w-5 bg-line-strong" />

      {HUBS.map((hub) => {
        const active = current?.hub === hub.id;
        return (
          <Tooltip key={hub.id}>
            <TooltipTrigger
              render={
                <Link
                  href={viewById(hub.home).href}
                  aria-label={hub.title}
                  aria-current={active ? "true" : undefined}
                  className={cn(button, active && activeButton)}
                />
              }
            >
              <hub.icon className="size-[18px]" strokeWidth={1.7} />
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
              {hub.title}
            </TooltipContent>
          </Tooltip>
        );
      })}

      <span className="flex-1" />

      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              href={settings.href}
              aria-label={settings.title}
              aria-current={current?.id === "settings" ? "page" : undefined}
              className={cn(button, current?.id === "settings" && activeButton)}
            />
          }
        >
          <settings.icon className="size-[18px]" strokeWidth={1.7} />
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          {settings.title}
        </TooltipContent>
      </Tooltip>
    </nav>
  );
}
