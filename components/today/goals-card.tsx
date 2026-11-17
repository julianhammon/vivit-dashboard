"use client";

import Link from "next/link";
import { Flag } from "lucide-react";
import { Card, Skeleton } from "@/components/common/card";
import { GoalBar, PaceTag, deadlineText, useMarkReached } from "@/components/goals/goal-parts";
import { useGoalData } from "@/lib/goals/use-goals";
import { useUI } from "@/lib/ui-store";

/** Goals on Today: the nearest few, how far along, and whether they are on track. */
export function GoalsTodayCard({ now }: { now: Date }) {
  const data = useGoalData(now);
  const openGoal = useUI((s) => s.openGoal);
  useMarkReached(data);

  if (!data.ready) {
    return (
      <Card title="Goals">
        <div className="space-y-2 px-3.5 py-3">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Goals"
      aside={
        <Link href="/habits" className="ml-auto text-[11.5px] text-ink-3 hover:text-ink">
          {data.going.length ? `${data.going.length} going` : "All goals"}
        </Link>
      }
    >
      {data.going.length === 0 ? (
        <div className="flex items-center gap-3 px-3.5 py-2.5">
          <span className="min-w-0 flex-1 text-[13.5px] text-ink-2 pointer-coarse:text-[14.5px]">{data.reached.length ? "Every goal reached." : "No long-term goals yet"}</span>
          <button
            type="button"
            onClick={() => openGoal(null)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line-strong px-2.5 text-[12.5px] text-ink outline-none hover:border-gold-line focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:text-[13.5px]"
          >
            <Flag className="size-3.5" strokeWidth={1.9} />
            Add
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {data.going.slice(0, 3).map((s) => (
            <li key={s.goal.id}>
              <Link href="/habits" className="block px-3.5 py-2.5 outline-none hover:bg-hover focus-visible:bg-hover" data-goal={s.goal.title}>
                <span className="flex items-baseline gap-2 text-[13.5px] pointer-coarse:text-[14.5px]">
                  <span className="min-w-0 flex-1 truncate text-ink">{s.goal.title}</span>
                  <PaceTag s={s} />
                </span>
                <GoalBar s={s} className="mt-1.5" />
                <span className="mt-1 block text-[11.5px] text-ink-3 tabular">{deadlineText(s)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
