import { ViewFrame } from "@/components/common/view-frame";
import { viewById, type ViewId } from "@/lib/nav";

/** An honest placeholder for a view that is planned but not built. */
export function ComingSoon({ view, milestone, points }: { view: ViewId; milestone: string; points: string[] }) {
  const current = viewById(view);
  const Icon = current.icon;

  return (
    <ViewFrame view={view}>
      <div className="mx-auto max-w-[560px] py-6 md:py-14">
        <div className="grid size-12 place-items-center rounded-lg border border-line-strong text-gold">
          <Icon className="size-[22px]" strokeWidth={1.6} />
        </div>
        <h1 className="mt-5 font-display text-[34px] leading-[1.1] font-medium md:text-[38px]">{current.title}</h1>
        <p className="mt-2 text-[15px] text-ink-2">{current.summary}</p>

        <section className="mt-7 rounded-lg border border-line bg-panel">
          <header className="flex h-10 items-center justify-between border-b border-line px-3.5">
            <h2 className="font-display text-[17px] leading-none font-medium">What is coming</h2>
            <span className="label-caps text-gold">{milestone}</span>
          </header>
          <ul className="py-1.5">
            {points.map((point) => (
              <li key={point} className="flex gap-3 px-3.5 py-2 text-[14px] leading-snug text-ink-2">
                <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-ink-4" />
                {point}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ViewFrame>
  );
}
