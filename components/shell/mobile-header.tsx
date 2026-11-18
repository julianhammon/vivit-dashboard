"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { Brand } from "@/components/shell/brand";
import { FocusPill } from "@/components/shell/focus-pill";
import { useUI } from "@/lib/ui-store";

/** The top bar on a phone. */
export function MobileHeader() {
  const setPalette = useUI((s) => s.setPalette);

  return (
    <header className="flex h-11 shrink-0 items-center justify-between border-b border-line bg-side pr-1.5 pl-4 md:hidden">
      <Link href="/" aria-label="VIVIT, go to Today" className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-gold/60">
        <Brand />
      </Link>
      <div className="flex items-center gap-1">
        <FocusPill compact />
        <button
          type="button"
          onClick={() => setPalette(true)}
          aria-label="Search"
          className="grid size-11 place-items-center rounded-full text-ink-2 outline-none active:bg-hover focus-visible:ring-2 focus-visible:ring-gold/60"
        >
          <Search className="size-5" strokeWidth={1.7} />
        </button>
      </div>
    </header>
  );
}
