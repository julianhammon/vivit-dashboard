import { cn } from "@/lib/utils";

// Small pieces shared by the Study page and its panels.

/** Something that went wrong, said plainly. Not in red: the school's colours are gold, black and white. */
export function Problem({ children, className }: { children?: React.ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className={cn("rounded-md border border-line-strong bg-panel px-3 py-2 text-[13px] leading-snug text-ink pointer-coarse:text-[14px]", className)}>
      {children}
    </p>
  );
}

/** A course's short code, like on homework rows: BIO. */
export function CourseCode({ code }: { code: string }) {
  return (
    <span className="shrink-0 rounded-[3px] border border-line-strong px-1 py-0.5 text-[9px] leading-none font-semibold tracking-[0.09em] text-ink-2">
      {code}
    </span>
  );
}

/** Lets card text written by the AI break anywhere rather than run off a narrow screen. */
export const cardText = "wrap-anywhere whitespace-pre-line";
