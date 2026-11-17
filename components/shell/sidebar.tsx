"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { Search } from "lucide-react";
import { Brand } from "@/components/shell/brand";
import { MiniCalendar } from "@/components/shell/mini-calendar";
import { HUBS, hubById, viewById, viewForPath, viewsInHub } from "@/lib/nav";
import { COURSES, ITEMS } from "@/lib/sample";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

/**
 * What the sidebar shows: navigation for the current hub, the course list and
 * the month. It is rendered twice, docked on wide screens and inside a drawer
 * on narrow ones, where `roomy` gives touch-sized rows.
 */
export function SidebarContent({ roomy = false, onNavigate }: { roomy?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const setPalette = useUI((s) => s.setPalette);
  const current = viewForPath(pathname);
  const hub = hubById(current?.hub ?? "life") ?? HUBS[0];
  const views = viewsInHub(hub.id);
  const otherHubs = HUBS.filter((h) => h.id !== hub.id);
  const settings = viewById("settings");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex shrink-0 items-center border-b border-line px-4", roomy ? "h-[52px]" : "h-11")}>
        <Brand />
      </div>

      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          setPalette(true);
        }}
        className={cn(
          "mx-3 mt-3 mb-1 flex shrink-0 items-center gap-2 rounded-sm border border-line-strong pr-2 pl-2.5 text-left text-ink-3 outline-none transition-colors hover:border-ink-4 hover:text-ink-2 focus-visible:ring-2 focus-visible:ring-gold/60",
          roomy ? "h-11 text-[15px]" : "h-[30px] text-[12.5px]",
        )}
      >
        <Search className={roomy ? "size-[18px]" : "size-[15px]"} strokeWidth={1.7} />
        <span className="flex-1 truncate">Search or jump to</span>
        {!roomy && (
          <kbd className="rounded-[3px] border border-line-strong px-[5px] py-[3px] font-sans text-[10.5px] leading-none font-medium">
            Ctrl K
          </kbd>
        )}
      </button>

      <div className="scroll-y min-h-0 flex-1 pb-3">
        <SectionLabel>{hub.title}</SectionLabel>
        <nav aria-label={hub.title} className="flex flex-col gap-px px-2">
          {views.map((view) => (
            <NavRow
              key={view.id}
              href={view.href}
              icon={view.icon}
              active={current?.id === view.id}
              roomy={roomy}
              onClick={onNavigate}
              trailing={view.id === "homework" ? String(ITEMS.length) : undefined}
            >
              {view.title}
            </NavRow>
          ))}
        </nav>

        {/* On a phone there is no ribbon, so the other hubs are listed here. */}
        {roomy && (
          <div className="md:hidden">
            <SectionLabel>Hubs</SectionLabel>
            <nav aria-label="Hubs" className="flex flex-col gap-px px-2">
              {otherHubs.map((h) => (
                <NavRow key={h.id} href={viewById(h.home).href} icon={h.icon} roomy onClick={onNavigate}>
                  {h.title}
                </NavRow>
              ))}
              <NavRow
                href={settings.href}
                icon={settings.icon}
                active={current?.id === "settings"}
                roomy
                onClick={onNavigate}
              >
                {settings.title}
              </NavRow>
            </nav>
          </div>
        )}

        {hub.id === "life" && (
          <>
            <SectionLabel>Courses</SectionLabel>
            <ul className="flex flex-col gap-px px-2">
              {COURSES.map((course) => (
                <li
                  key={course.code}
                  className={cn(
                    "flex items-center gap-2.5 px-3 text-ink-2",
                    roomy ? "h-11 text-[15px]" : "h-[30px] text-[13px]",
                  )}
                >
                  <span className="w-8 shrink-0 rounded-[3px] border border-line-strong py-[3px] text-center text-[9.5px] leading-none font-semibold tracking-[0.08em] text-ink-3">
                    {course.code}
                  </span>
                  <span className="truncate">{course.name}</span>
                  <span className="ml-auto text-[11.5px] text-ink-3 tabular">{course.open}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <MiniCalendar />
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="label-caps px-5 pt-4 pb-1.5 text-ink-3">{children}</div>;
}

function NavRow({
  href,
  icon: Icon,
  active = false,
  roomy,
  trailing,
  onClick,
  children,
}: {
  href: string;
  icon: LucideIcon;
  active?: boolean;
  roomy: boolean;
  trailing?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-sm px-3 text-ink-2 outline-none transition-colors hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60",
        roomy ? "h-11 text-[15px]" : "h-[30px] text-[13px]",
        active && "bg-hover text-ink",
      )}
    >
      <Icon
        className={cn("shrink-0", roomy ? "size-[18px]" : "size-[15px]", active ? "text-gold" : "text-ink-3")}
        strokeWidth={1.7}
      />
      <span className="truncate">{children}</span>
      {trailing !== undefined && <span className="ml-auto text-[11.5px] text-ink-3 tabular">{trailing}</span>}
    </Link>
  );
}
