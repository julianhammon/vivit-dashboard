import { X } from "lucide-react";
import { cn } from "@/lib/utils";

// Shared pieces for panels and sheets: buttons, the sheet frame and a progress bar.

export const primaryButton =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-gold px-4 text-[14px] font-medium text-black outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50 pointer-coarse:h-12 pointer-coarse:text-[15px]";

export const quietButton =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-line-strong px-4 text-[14px] text-ink-2 outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-50 pointer-coarse:h-12 pointer-coarse:text-[15px]";

export const chipButton =
  "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[12.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:px-3.5 pointer-coarse:text-[14px]";

/** A sheet from the bottom on a phone, a centred dialog on a laptop. `full` fills the phone's screen. */
export function sheetClass(full = false, wide = false): string {
  return cn(
    "gap-0 overflow-hidden bg-side p-0 ring-line",
    wide ? "md:max-w-[640px]" : "md:max-w-[480px]",
    "md:max-h-[88vh]",
    "max-md:top-auto max-md:bottom-0 max-md:left-0 max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0",
    full
      ? "max-md:top-0 max-md:h-full max-md:max-h-none max-md:rounded-none max-md:pt-[env(safe-area-inset-top)] max-md:pb-[env(safe-area-inset-bottom)]"
      : "max-md:max-h-[calc(100%-env(safe-area-inset-top)-12px)] max-md:rounded-t-2xl max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)]",
  );
}

export function SheetHeader({ title, onClose, children }: { title: React.ReactNode; onClose: () => void; children?: React.ReactNode }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line pr-1.5 pl-4">
      <span className="min-w-0 truncate font-display text-[19px] leading-none font-medium">{title}</span>
      <span className="ml-auto flex items-center gap-2">{children}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="grid size-9 shrink-0 place-items-center rounded-full text-ink-3 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:size-11"
      >
        <X className="size-[18px]" strokeWidth={1.7} />
      </button>
    </header>
  );
}

/** A thin bar for how well something is known, 0 to 1. */
export function MasteryBar({ value, className }: { value: number | null; className?: string }) {
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-line-strong", className)} role="presentation">
      <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${Math.round((value ?? 0) * 100)}%` }} />
    </div>
  );
}
