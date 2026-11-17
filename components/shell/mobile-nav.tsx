"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { Menu, Sparkles } from "lucide-react";
import { viewById, viewForPath, type ViewId } from "@/lib/nav";
import { useUI } from "@/lib/ui-store";
import { cn } from "@/lib/utils";

const LEFT: ViewId[] = ["today", "homework"];
const RIGHT: ViewId[] = ["calendar"];

const slot =
  "flex flex-col items-center justify-center gap-[3px] text-[10.5px] font-medium outline-none focus-visible:text-gold";

/** The tab bar along the bottom of a phone, with the assistant in the middle. */
export function MobileNav() {
  const pathname = usePathname();
  const drawer = useUI((s) => s.drawer);
  const openDrawer = useUI((s) => s.openDrawer);
  const current = viewForPath(pathname);
  const inTabs = current ? [...LEFT, ...RIGHT].includes(current.id) : false;

  return (
    <nav aria-label="Main" className="area-nav border-t border-line bg-side">
      <div className="grid h-14 grid-cols-5">
        {LEFT.map((id) => (
          <Tab key={id} id={id} active={current?.id === id} />
        ))}

        <button type="button" onClick={() => openDrawer("assistant")} aria-label="Assistant" className={slot}>
          <span className="grid size-11 place-items-center rounded-full bg-gold text-black active:scale-95">
            <Sparkles className="size-[22px]" strokeWidth={1.8} />
          </span>
        </button>

        {RIGHT.map((id) => (
          <Tab key={id} id={id} active={current?.id === id} />
        ))}

        <button
          type="button"
          onClick={() => openDrawer("nav")}
          aria-expanded={drawer === "nav"}
          className={cn(slot, !inTabs || drawer === "nav" ? "text-gold" : "text-ink-3")}
        >
          <Menu className="size-[22px]" strokeWidth={1.7} />
          More
        </button>
      </div>
    </nav>
  );
}

function Tab({ id, active }: { id: ViewId; active: boolean }) {
  const view = viewById(id);
  const Icon: LucideIcon = view.icon;
  return (
    <Link
      href={view.href}
      aria-current={active ? "page" : undefined}
      className={cn(slot, active ? "text-gold" : "text-ink-3")}
    >
      <Icon className="size-[22px]" strokeWidth={1.7} />
      {view.title}
    </Link>
  );
}
