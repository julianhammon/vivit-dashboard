import { cn } from "@/lib/utils";

export function Card({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-lg border border-line bg-panel", className)}>
      <header className="flex h-10 items-center gap-2 border-b border-line px-3.5">
        <h2 className="font-display text-[17px] leading-none font-medium">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** A small caps heading inside a list, with a hairline to the right. */
export function GroupLabel({ hot = false, children }: { hot?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("label-caps flex items-center gap-2 px-3.5 pt-3 pb-1 text-[9.5px]", hot ? "text-gold" : "text-ink-3")}>
      {children}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-hover", className)} />;
}
