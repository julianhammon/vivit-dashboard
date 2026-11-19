"use client";

import { Award, Lock, Target } from "lucide-react";
import { BarChart, type BarDatum, type Tick } from "@/components/charts/bar-chart";
import { Card, Skeleton } from "@/components/common/card";
import { MasteryBar } from "@/components/common/sheet";
import { ViewFrame } from "@/components/common/view-frame";
import { Stat } from "@/components/workouts/workouts-view";
import { BADGE_ICON, ChallengeList, xpNumber as n } from "@/components/xp/xp-parts";
import { formatLongDate } from "@/lib/dates";
import { fromISODate } from "@/lib/domain/local-date";
import { SOURCE_LABEL, XP_TABLE, shiftDay, type XpReport } from "@/lib/domain/xp";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { useXp } from "@/lib/xp/use-xp";

// Campus XP, for one student: points for the work put in, a level, three
// challenges a week and badges. Worked out on the device from what is saved
// there; grades never count.

const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dayText = (day: string) => monthDay.format(fromISODate(day));

export function XpView() {
  const now = useNow();
  const xp = useXp(now);

  return (
    <ViewFrame view="xp">
      <p className="label-caps min-h-[13px] text-[10.5px] tracking-[0.17em] text-gold">{now ? formatLongDate(now) : " "}</p>
      <h1 className="mt-2 font-display text-[34px] leading-[1.08] font-medium md:text-[38px]">Campus XP</h1>
      <p className="mt-2 min-h-[21px] text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">
        {xp ? (
          <>
            <b className="font-medium text-ink">Level {xp.level.level}</b>, {n(xp.level.needed - xp.level.into)} XP to level {xp.level.level + 1}. {n(xp.weekXp)} XP so far this
            week.
          </>
        ) : (
          " "
        )}
      </p>
      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-ink-3 pointer-coarse:text-[13px]">
        <Lock className="size-3.5 shrink-0" strokeWidth={1.8} />
        Worked out on this device from your own work. Grades never count.
      </p>

      {xp ? <Report xp={xp} /> : <Loading />}
    </ViewFrame>
  );
}

function Report({ xp }: { xp: XpReport }) {
  const earned = xp.badges.filter((b) => b.earnedOn).length;
  const done = xp.challenges.filter((c) => c.doneOn).length;
  const left = Math.round((Date.parse(shiftDay(xp.monday, 6)) - Date.parse(xp.today)) / 86_400_000) + 1;
  return (
    <>
      <LevelCard xp={xp} />

      <div className="mt-3 grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
        <Stat label="This week" value={n(xp.weekXp)} unit="XP" note={`${n(xp.todayXp)} today`} />
        <Stat label="Day streak" value={String(xp.streak)} unit={xp.streak === 1 ? "day" : "days"} note={xp.streak ? `Best: ${xp.bestStreak} in a row` : "Earn some XP today"} />
        <Stat label="Badges" value={String(earned)} unit={`of ${xp.badges.length}`} note="+50 XP each" />
        <Stat label="Challenges" value={String(done)} unit={`of ${xp.challenges.length}`} note={left === 1 ? "Last day of the week" : `${left} days left this week`} />
      </div>

      <div className="mt-3 grid grid-cols-1 items-start gap-3 @[700px]:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <Card title="This week's challenges" aside={<span className="ml-auto text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">New each Monday</span>}>
            <ChallengeList challenges={xp.challenges} />
            <p className="border-t border-line px-3.5 py-2.5 text-[11.5px] leading-snug text-ink-3 pointer-coarse:text-[12.5px]">
              Picked from your last four weeks: homework, studying and the rest of life. Each target is about your usual week.
            </p>
          </Card>
          <WeeksCard xp={xp} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <SourcesCard xp={xp} />
          <RecentCard xp={xp} />
        </div>
      </div>

      <BadgesCard xp={xp} />
      <HowCard />
    </>
  );
}

function LevelCard({ xp }: { xp: XpReport }) {
  const { level, into, needed, fraction, next } = xp.level;
  return (
    <section className="mt-[18px] flex items-center gap-4 rounded-lg border border-line bg-panel px-4 py-3.5" data-level={level}>
      <div className="flex shrink-0 flex-col items-center border-r border-line pr-4">
        <span className="label-caps text-[9.5px] text-ink-3">Level</span>
        <span className="min-w-10 text-center font-display text-[44px] leading-none font-medium text-gold tabular">{level}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-ink-2 pointer-coarse:text-[14px]">
          <b className="font-medium text-ink tabular">{n(into)}</b> of {n(needed)} XP to level {level + 1}
        </p>
        <MasteryBar value={fraction} className="mt-2 h-2" />
        <p className="mt-2 text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
          {n(xp.totalXp)} XP in all. Level {level + 1} at {n(next)}.
        </p>
      </div>
    </section>
  );
}

/** A round step for the axis: 1, 2, 2.5 or 5 times a power of ten. */
function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1)));
  return ([1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power) as number;
}

const axisText = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}k` : String(v));

function WeeksCard({ xp }: { xp: XpReport }) {
  const most = Math.max(100, ...xp.weeks.map((w) => w.points));
  const step = niceStep(most / 3);
  const top = Math.ceil(most / step) * step;
  const ticks: Tick[] = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => ({ value: i * step, label: axisText(i * step) }));
  const bars: BarDatum[] = xp.weeks.map((w, i) => {
    const last = i === xp.weeks.length - 1;
    return {
      key: w.monday,
      value: w.points,
      axis: (xp.weeks.length - 1 - i) % 2 === 0 ? dayText(w.monday) : "",
      name: last ? "This week" : `Week of ${dayText(w.monday)}`,
      display: `${n(w.points)} XP`,
      detail: w.challenges ? `${w.challenges} of 3 challenges done` : undefined,
    };
  });
  const total = xp.weeks.reduce((sum, w) => sum + w.points, 0);
  const past = xp.weeks.slice(0, -1).filter((w) => w.points > 0);
  return (
    <Card title="XP each week" aside={<span className="ml-auto text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">Last 8 weeks</span>}>
      <div className="px-3.5 pt-3 pb-3" data-xp-weeks>
        <p className="text-[13px] text-ink-2 pointer-coarse:text-[14px]">
          {total === 0
            ? "Nothing earned in the last 8 weeks yet."
            : past.length >= 2
              ? `About ${n(past.reduce((sum, w) => sum + w.points, 0) / past.length)} XP in a week you were active.`
              : `${n(total)} XP in the last 8 weeks.`}
        </p>
        <BarChart className="mt-3" data={bars} max={top} ticks={ticks} label="XP each week, the last 8 weeks" head={["Week", "XP"]} height={104} />
      </div>
    </Card>
  );
}

function SourcesCard({ xp }: { xp: XpReport }) {
  const most = Math.max(1, ...xp.weekSources.map((s) => s.points));
  return (
    <Card title="This week by source">
      {xp.weekSources.length === 0 ? (
        <p className="px-3.5 py-3 text-[13px] text-ink-3 pointer-coarse:text-[14px]">Nothing yet this week. Finish homework, study, tick off a habit or work out to earn some.</p>
      ) : (
        <ul className="space-y-2.5 px-3.5 py-3">
          {xp.weekSources.map((s) => (
            <li key={s.source} data-source={s.source}>
              <div className="flex items-baseline gap-2 text-[13px] pointer-coarse:text-[14px]">
                <span className="min-w-0 flex-1 truncate text-ink-2">{SOURCE_LABEL[s.source]}</span>
                <span className="shrink-0 font-medium tabular">{n(s.points)} XP</span>
              </div>
              <MasteryBar value={Math.max(0.02, s.points / most)} className="mt-1" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentCard({ xp }: { xp: XpReport }) {
  const recent = xp.earned.slice(0, 5);
  const when = (day: string) => (day === xp.today ? "Today" : day === shiftDay(xp.today, -1) ? "Yesterday" : dayText(day));
  return (
    <Card title="Earned lately">
      {recent.length === 0 ? (
        <p className="px-3.5 py-3 text-[13px] text-ink-3 pointer-coarse:text-[14px]">Badges and finished challenges show here, with the day you earned them.</p>
      ) : (
        <ul className="divide-y divide-line">
          {recent.map((e) => {
            const Icon = e.kind === "badge" ? (BADGE_ICON[e.key] ?? Award) : Target;
            return (
              <li key={e.key} className="flex items-center gap-3 px-3.5 py-2.5" data-earned={e.key}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gold text-black">
                  <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] pointer-coarse:text-[14.5px]">{e.title}</span>
                  <span className="block text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
                    {e.kind === "badge" ? "Badge" : "Weekly challenge"} · {when(e.on)}
                  </span>
                </span>
                <span className="shrink-0 text-[11.5px] text-ink-3 tabular pointer-coarse:text-[12.5px]">+50 XP</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function BadgesCard({ xp }: { xp: XpReport }) {
  const earned = xp.badges.filter((b) => b.earnedOn).length;
  return (
    <Card title="Badges" className="mt-3" aside={<span className="ml-auto text-[11.5px] text-ink-3 tabular pointer-coarse:text-[12.5px]">{earned} of {xp.badges.length} earned</span>}>
      <ul className="grid grid-cols-1 gap-px bg-line @[480px]:grid-cols-2 @[860px]:grid-cols-4">
        {xp.badges.map((b) => {
          const Icon = BADGE_ICON[b.badge.key] ?? Award;
          return (
            <li key={b.badge.key} className="flex gap-3 bg-panel px-3.5 py-3" data-badge={b.badge.key} data-earned={b.earnedOn ? true : undefined}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", b.earnedOn ? "bg-gold text-black" : "border border-line-strong text-ink-4")}>
                <Icon className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[13.5px] font-medium pointer-coarse:text-[14.5px]", !b.earnedOn && "text-ink-2")}>{b.badge.title}</span>
                <span className="block text-[12px] leading-snug text-ink-3 pointer-coarse:text-[13px]">{b.badge.description}</span>
                {b.earnedOn ? (
                  <span className="mt-1 block text-[11.5px] text-ink-2 pointer-coarse:text-[12.5px]">Earned {dayText(b.earnedOn)}</span>
                ) : (
                  <span className="mt-1.5 flex items-center gap-2">
                    <MasteryBar value={Math.min(1, b.value / b.badge.target)} className="h-1 flex-1" />
                    <span className="shrink-0 text-[11px] text-ink-3 tabular pointer-coarse:text-[12px]">
                      <span className="sr-only">Not yet: </span>
                      {n(Math.min(b.value, b.badge.target))} / {n(b.badge.target)}
                    </span>
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function HowCard() {
  return (
    <Card title="How XP adds up" className="mt-3">
      <dl className="grid grid-cols-1 gap-x-8 px-3.5 py-2 @[560px]:grid-cols-2">
        {XP_TABLE.map((row) => (
          <div key={row.what} className="flex items-baseline gap-3 py-1.5 text-[13px] pointer-coarse:text-[14px]">
            <dt className="min-w-0 flex-1 text-ink-2">{row.what}</dt>
            <dd className="shrink-0 font-medium tabular">{row.xp}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-line px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-3 pointer-coarse:text-[13px]">
        XP is for the work you put in, never for grades. It is worked out from what is saved on this device, so taking something back takes its XP with it. Badges and
        challenges are dated the day you reached them.
      </p>
    </Card>
  );
}

function Loading() {
  return (
    <div className="mt-[18px] space-y-3">
      <Skeleton className="h-24" />
      <div className="grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 @[700px]:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </div>
  );
}
