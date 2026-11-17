"use client";

import { Plus } from "lucide-react";
import { useUI } from "@/lib/ui-store";

/** On a phone, the main action floats above the tab bar. Adding an assignment unless told otherwise. */
export function AddFab({ label = "Add assignment", onClick }: { label?: string; onClick?: () => void }) {
  const openEditor = useUI((s) => s.openEditor);
  return (
    <button
      type="button"
      onClick={onClick ?? (() => openEditor())}
      aria-label={label}
      className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+72px)] z-20 grid size-14 place-items-center rounded-full bg-gold text-black shadow-[0_6px_20px_rgb(0_0_0/0.5)] outline-none focus-visible:ring-2 focus-visible:ring-white/70 active:scale-95 md:hidden"
    >
      <Plus className="size-6" strokeWidth={2} />
    </button>
  );
}
