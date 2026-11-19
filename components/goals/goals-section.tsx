"use client";

import Link from "next/link";
import { Flag, Plus } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { Card, Skeleton } from "@/components/common/card";
import { GoalBar, NumberUpdate, PaceTag, StepList, deadlineText, goalLine, useMarkReached } from "@/components/goals/goal-parts";
import { formatShortDate } from "@/lib/dates";
import { percent, useGoalData, type GoalStats } from "@/lib/goals/use-goals";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";

/** Long-term goals, on the Habits and goals page: where each stands, whether it is on track, and the ones reached. */
export function GoalsSection() {
  const now = useNow();
  const data = useGoalData(now);
  const openGoal = useUI((s) => s.openGoal);
  useMarkReached(data);

  const behind = data.going.filter((g) => g.pace === "behind").length;
  const onTrack = data.going.filter((g) => g.pace === "ahead" || g.pace === "on track").length;
  const summary = !data.ready
    ? ""
    : data.going.length === 0
      ? ""
      : [`${data.going.length} going`, onTrack ? `${onTrack} on track` : "", behind ? `${behind} behind` : ""].filter(Boolean).join(" · ");

  return (
    <section aria-label="Goals" className="mt-8">
      <div className="flex items-center gap-3">
        <h2 className="font-display text-[26px] leading-none font-medium">Goals</h2>
        <span className="text-[12.5px] text-ink-3 pointer-coarse:text-[13.5px]">{summary}</span>
        <ActionButton className="ml-auto" onClick={() => openGoal(null)}>
          <Plus />
          Add goal
        </ActionButton>
      </div>

      {!data.ready ? (
        <div className="mt-3 grid grid-cols-1 gap-3 @[700px]:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <>
          {data.going.length === 0 ? (
            <Card title="Set a goal" className="mt-3">
              <div className="px-3.5 py-3 text-[13.5px] leading-relaxed text-ink-2 pointer-coarse:text-[14.5px]">
                <p>
                  A goal can be a number you keep up to date (“read 20 books this year”), money you are saving, a list of steps to tick off (“apply to 5
                  colleges”), or a lift to reach, with a deadline if you like. VIVIT says whether you are on track.
                </p>
                <button
                  type="button"
                  onClick={() => openGoal(null)}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-md bg-gold px-3.5 text-[13.5px] font-medium text-black outline-none focus-visible:ring-2 focus-visible:ring-white/70 pointer-coarse:h-11"
                >
                  <Flag className="size-4" strokeWidth={1.9} />
                  Add a goal
                </button>
              </div>
            </Card>
          ) : (
            <div className="mt-3 grid grid-cols-1 items-start gap-3 @[700px]:grid-cols-2">
              {data.going.map((s) => (
                <GoalCard key={s.goal.id} s={s} onOpen={() => openGoal(s.goal.id)} />
              ))}
            </div>
          )}

          {data.reached.length > 0 && (
            <Card title="Reached" className="mt-3" aside={<span className="ml-auto text-[11.5px] text-ink-3">{data.reached.length}</span>}>
              <ul className="divide-y divide-line">
                {data.reached.map((s) => (
                  <li key={s.goal.id}>
                    <button
                      type="button"
                      onClick={() => openGoal(s.goal.id)}
                      className="flex w-full items-baseline gap-3 px-3.5 py-2.5 text-left outline-none hover:bg-hover focus-visible:bg-hover pointer-coarse:py-3"
                      data-reached={s.goal.title}
                    >
                      <span className="min-w-0 flex-1 truncate text-[14px] pointer-coarse:text-[15px]">{s.goal.title}</span>
                      <span className="shrink-0 text-[12px] text-ink-3">{s.goal.achieved_at ? formatShortDate(new Date(s.goal.achieved_at)) : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </section>
  );
}

function GoalCard({ s, onOpen }: { s: GoalStats; onOpen: () => void }) {
  const g = s.goal;
  return (
    <section className="min-w-0 rounded-lg border border-line bg-panel" data-goal={g.title}>
      <button type="button" onClick={onOpen} className="block w-full px-3.5 pt-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:ring-inset">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate font-display text-[18px] leading-tight font-medium">{g.title}</span>
          <PaceTag s={s} />
        </span>
        <span className="mt-0.5 block truncate text-[12.5px] text-ink-3 pointer-coarse:text-[13.5px]">{goalLine(s)}</span>
      </button>
      <div className="px-3.5 pt-2.5">
        <GoalBar s={s} />
        <div className="mt-1.5 flex gap-3 text-[11.5px] text-ink-3 tabular pointer-coarse:text-[12.5px]">
          <span>{percent(s.progress.fraction)}</span>
          <span className="ml-auto">{deadlineText(s)}</span>
        </div>
      </div>
      <div className="px-3.5 pt-2.5 pb-3">
        {(g.measure === "number" || g.measure === "money") && <NumberUpdate s={s} />}
        {g.measure === "steps" && <StepList s={s} />}
        {g.measure === "lift" && (
          <p className="text-[12.5px] leading-relaxed text-ink-3 pointer-coarse:text-[13.5px]">
            Goes up when you lift heavier in a{" "}
            <Link href="/workouts" className="text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink">
              workout
            </Link>
            .
          </p>
        )}
        {g.note && <p className="mt-2 text-[12.5px] leading-relaxed text-ink-2">{g.note}</p>}
      </div>
    </section>
  );
}
