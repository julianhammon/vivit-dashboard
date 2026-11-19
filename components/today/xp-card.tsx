"use client";

import Link from "next/link";
import { Card, Skeleton } from "@/components/common/card";
import { MasteryBar } from "@/components/common/sheet";
import { ChallengeList, xpNumber as n } from "@/components/xp/xp-parts";
import { useXp } from "@/lib/xp/use-xp";

/** Campus XP on Today: the level, the way to the next, and this week's three challenges. */
export function XpTodayCard({ now }: { now: Date }) {
  const xp = useXp(now);

  if (!xp) {
    return (
      <Card title="Campus XP">
        <div className="space-y-2 px-3.5 py-3">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Campus XP"
      aside={
        <Link href="/xp" className="ml-auto text-[11.5px] text-ink-3 tabular hover:text-ink pointer-coarse:text-[12.5px]">
          {n(xp.weekXp)} XP this week
        </Link>
      }
    >
      <Link href="/xp" className="block border-b border-line px-3.5 py-2.5 outline-none hover:bg-hover focus-visible:bg-hover" data-xp-today={xp.level.level}>
        <span className="flex items-baseline gap-2">
          <b className="font-display text-[20px] leading-none font-medium text-gold">Level {xp.level.level}</b>
          <span className="ml-auto text-[12px] text-ink-3 tabular pointer-coarse:text-[13px]">
            {n(xp.level.needed - xp.level.into)} XP to level {xp.level.level + 1}
          </span>
        </span>
        <MasteryBar value={xp.level.fraction} className="mt-2" />
      </Link>
      <ChallengeList challenges={xp.challenges} compact />
    </Card>
  );
}
