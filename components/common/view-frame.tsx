import { ChevronRight } from "lucide-react";
import { hubById, viewById, type ViewId } from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * The frame every view sits in: a breadcrumb bar with the view's actions
 * (tablet and up), then one scrolling column. The column is a container, so
 * a view lays itself out by the room it actually has, not by the window.
 */
export function ViewFrame({
  view,
  actions,
  className,
  children,
}: {
  view: ViewId;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const current = viewById(view);
  const hub = hubById(current.hub);

  return (
    <>
      <header className="hidden h-[46px] shrink-0 items-center gap-2 border-b border-line px-6 text-[12.5px] text-ink-3 md:flex lg:px-8">
        {hub && (
          <>
            <span>{hub.title}</span>
            <ChevronRight className="size-3" strokeWidth={2} />
          </>
        )}
        <span className="font-medium text-ink-2">{current.title}</span>
        <span className="flex-1" />
        {actions}
      </header>
      <div className="scroll-y min-h-0 flex-1">
        <div className={cn("@container mx-auto w-full max-w-[1120px] px-4 pt-5 pb-28 md:px-6 md:pb-8 lg:px-8", className)}>
          {children}
        </div>
      </div>
    </>
  );
}
