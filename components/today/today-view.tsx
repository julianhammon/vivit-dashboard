"use client";

import { useState } from "react";
import { Check, Clock, Plus } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { ViewFrame } from "@/components/common/view-frame";
import {
  addDays,
  dueLabel,
  formatDuration,
  formatLongDate,
  formatShortDate,
  greeting,
  startOfDay,
  todayOrTonight,
  weekdayInitial,
  weekdayName,
} from "@/lib/dates";
import {
  DONE_EARLIER_TODAY,
  HABITS,
  ITEMS,
  LOAD_NEXT_7_DAYS,
  NEXT_TEST,
  STATS,
  type SampleItem,
} from "@/lib/sample";
import { soon } from "@/lib/soon";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const COUNT = ["Nothing needs", "One thing needs", "Two things need", "Three things need", "Four things need", "Five things need"];

function toggled(set: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/**
 * The Life Hub home screen. This milestone it runs on sample data: checking
 * things off works, but nothing is saved. The layout is the real one.
 */
export function TodayView() {
  const now = useNow();
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set());
  const [habitsDone, setHabitsDone] = useState<ReadonlySet<string>>(
    () => new Set(HABITS.filter((h) => h.done).map((h) => h.id)),
  );

  const today = now ? startOfDay(now) : null;
  const when = now ? todayOrTonight(now.getHours()) : "today";

  const dueNow = ITEMS.filter((item) => item.dueInDays <= 0);
  const openNow = dueNow.filter((item) => !done.has(item.id));
  const minutesLeft = openNow.reduce((sum, item) => sum + (item.estimateMin ?? 0), 0);
  const totalToday = DONE_EARLIER_TODAY + dueNow.length;
  const finishedToday = totalToday - openNow.length;
  const openToday = ITEMS.filter((item) => item.dueInDays === 0 && !done.has(item.id));
  const nextDue = openToday.find((item) => item.dueTime) ?? openToday[0];
  const openCount = ITEMS.filter((item) => !done.has(item.id)).length;

  const groups = [
    { key: "overdue", label: "Overdue", hot: true, items: ITEMS.filter((item) => item.dueInDays < 0) },
    { key: "today", label: "Today", hot: false, items: ITEMS.filter((item) => item.dueInDays === 0) },
    { key: "upcoming", label: "Coming up", hot: false, items: ITEMS.filter((item) => item.dueInDays > 0) },
  ].filter((group) => group.items.length > 0);

  const maxLoad = Math.max(...LOAD_NEXT_7_DAYS.map((day) => day.minutes), 1);
  const heaviestIndex = LOAD_NEXT_7_DAYS.reduce((best, day, i, all) => (day.minutes > all[best].minutes ? i : best), 0);
  const heaviest = LOAD_NEXT_7_DAYS[heaviestIndex];

  return (
    <ViewFrame
      view="today"
      actions={
        <>
          <ActionButton onClick={() => soon("The focus timer")}>
            <Clock />
            Start focus
          </ActionButton>
          <ActionButton tone="gold" onClick={() => soon("Adding assignments", "the next milestone")}>
            <Plus />
            Add assignment
          </ActionButton>
        </>
      }
    >
      <p className="label-caps min-h-[13px] text-[10.5px] tracking-[0.17em] text-gold">{now ? formatLongDate(now) : " "}</p>
      <h1 className="mt-2 min-h-[37px] font-display text-[34px] leading-[1.08] font-medium md:min-h-[41px] md:text-[38px]">
        {now ? greeting(now.getHours()) : " "}
      </h1>
      <p className="mt-2 text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">
        {openNow.length === 0 ? (
          <b className="font-medium text-ink">Nothing needs you {when}.</b>
        ) : (
          <>
            <b className="font-medium text-ink">
              {COUNT[openNow.length] ?? `${openNow.length} things need`} you {when}
            </b>
            , about {formatDuration(minutesLeft)} of work.
          </>
        )}
      </p>

      <div className="mt-[18px] grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
        <Stat label="Today">
          <div className="flex items-center gap-3">
            <Ring value={finishedToday / totalToday} />
            <div className="min-w-0">
              <StatValue unit={`of ${totalToday} done`}>{finishedToday}</StatValue>
              <StatNote>{openNow.length === 0 ? "All done" : `${openNow.length} left ${when}`}</StatNote>
            </div>
          </div>
        </Stat>
        <Stat label="Due today">
          <StatValue>{openToday.length}</StatValue>
          <StatNote>
            {nextDue ? `${nextDue.course}${nextDue.dueTime ? ` at ${nextDue.dueTime}` : ""}` : "Nothing else today"}
          </StatNote>
        </Stat>
        <Stat label="Streak">
          <StatValue unit="days">{STATS.streakDays}</StatValue>
          <StatNote>Best so far: {STATS.bestStreak}</StatNote>
        </Stat>
        <Stat label="Focus">
          <StatValue unit="min">{STATS.focusMin}</StatValue>
          <Meter value={STATS.focusMin / STATS.focusGoalMin} className="mt-2" />
          <div className="mt-[5px] flex justify-between text-[10.5px] text-ink-3 tabular">
            <span>Goal {STATS.focusGoalMin} min</span>
            <span>{Math.round((STATS.focusMin / STATS.focusGoalMin) * 100)}%</span>
          </div>
        </Stat>
      </div>

      <div className="mt-3 grid grid-cols-1 items-start gap-3.5 @[700px]:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
        <Card
          title="Needs attention"
          aside={
            openCount > 0 && (
              <span className="rounded-full bg-gold px-1.5 py-0.5 text-[10.5px] leading-tight font-semibold text-black tabular">
                {openCount}
              </span>
            )
          }
        >
          <div className="pb-1.5">
            {groups.map((group) => {
              const left = group.items.filter((item) => !done.has(item.id)).length;
              return (
                <div key={group.key}>
                  <div className={cn("label-caps flex items-center gap-2 px-3.5 pt-3 pb-1 text-[9.5px]", group.hot && left > 0 ? "text-gold" : "text-ink-3")}>
                    {group.label} · {left}
                    <span className="h-px flex-1 bg-line" />
                  </div>
                  <ul>
                    {group.items.map((item) => (
                      <AttentionRow
                        key={item.id}
                        item={item}
                        done={done.has(item.id)}
                        when={when}
                        today={today}
                        onToggle={() => setDone((prev) => toggled(prev, item.id))}
                      />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="flex min-w-0 flex-col gap-3">
          <Card title="Next 7 days" aside={<span className="ml-auto text-[11.5px] text-ink-3">Workload by day</span>}>
            <div className="grid grid-cols-7 gap-2 px-4 pt-3 pb-1.5">
              {LOAD_NEXT_7_DAYS.map((day, i) => {
                const date = today ? addDays(today, i) : null;
                return (
                  <div key={i} className="flex flex-col items-center gap-0.5">
                    <div className="mb-[5px] flex h-10 w-full items-end justify-center">
                      <div
                        className={cn("w-full max-w-5 rounded-t-[2px]", i === 0 ? "bg-gold" : "bg-[#2c2c2c]")}
                        style={{ height: Math.max(2, Math.round((day.minutes / maxLoad) * 40)) }}
                      />
                    </div>
                    <span className={cn("text-[9.5px] font-semibold tracking-[0.08em]", i === 0 ? "text-gold" : "text-ink-4")}>
                      {date ? weekdayInitial(date) : " "}
                    </span>
                    <span className={cn("text-[11.5px] tabular", i === 0 ? "text-gold" : "text-ink-3")}>
                      {date ? date.getDate() : " "}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="px-3.5 pt-0.5 pb-3 text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
              Heaviest day:{" "}
              <b className="font-medium text-ink-2">
                {heaviestIndex === 0 ? "today" : today ? weekdayName(addDays(today, heaviestIndex)) : " "}
              </b>
              {heaviest.reason ? `, ${heaviest.reason}.` : "."}
            </p>
          </Card>

          <Card
            title="Next test"
            aside={
              <span className="ml-auto text-[11.5px] text-ink-3">
                {today ? formatShortDate(addDays(today, NEXT_TEST.inDays)) : ""}
              </span>
            }
          >
            <div className="flex items-center gap-3.5 px-3.5 pt-3 pb-2.5">
              <div className="w-[60px] shrink-0 border-r border-line pr-3.5 text-center">
                <b className="block font-display text-[38px] leading-[0.95] font-medium text-gold">{NEXT_TEST.inDays}</b>
                <span className="label-caps text-[9.5px] text-ink-3">days</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-[17px] leading-[1.15] font-medium">
                  {NEXT_TEST.course} · {NEXT_TEST.unit}
                </div>
                <div className="mt-0.5 truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{NEXT_TEST.topic}</div>
                <Meter value={NEXT_TEST.mastery / 100} className="mt-2" />
                <div className="mt-[5px] flex justify-between text-[10.5px] text-ink-3 tabular">
                  <span>Mastery</span>
                  <span>{NEXT_TEST.mastery}%</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2 px-3.5 pb-3">
              <ActionButton tone="gold-line" onClick={() => soon("Study sessions")}>
                Study now
              </ActionButton>
              <ActionButton tone="ghost" onClick={() => soon("Flashcards")}>
                Make flashcards
              </ActionButton>
            </div>
          </Card>

          <Card
            title="Habits"
            aside={
              <span className="ml-auto text-[11.5px] text-ink-3 tabular">
                {habitsDone.size} of {HABITS.length}
              </span>
            }
          >
            <ul className="py-1.5">
              {HABITS.map((habit) => {
                const isDone = habitsDone.has(habit.id);
                return (
                  <li key={habit.id} className="flex items-center gap-3 px-3.5 py-1.5 pointer-coarse:py-2">
                    <CheckCircle
                      checked={isDone}
                      label={habit.name}
                      onToggle={() => setHabitsDone((prev) => toggled(prev, habit.id))}
                    />
                    <span className={cn("text-[13px] pointer-coarse:text-[15px]", isDone && "text-ink-2")}>{habit.name}</span>
                    <span className="ml-auto text-[11.5px] text-ink-3 tabular pointer-coarse:text-[12.5px]">
                      {habit.streak} days
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>

      {/* On a phone the main action floats above the tab bar. */}
      <button
        type="button"
        onClick={() => soon("Adding assignments", "the next milestone")}
        aria-label="Add assignment"
        className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+72px)] z-20 grid size-14 place-items-center rounded-full bg-gold text-black shadow-[0_6px_20px_rgb(0_0_0/0.5)] outline-none focus-visible:ring-2 focus-visible:ring-white/70 active:scale-95 md:hidden"
      >
        <Plus className="size-6" strokeWidth={2} />
      </button>
    </ViewFrame>
  );
}

function AttentionRow({
  item,
  done,
  when,
  today,
  onToggle,
}: {
  item: SampleItem;
  done: boolean;
  when: "today" | "tonight";
  today: Date | null;
  onToggle: () => void;
}) {
  const overdue = item.dueInDays < 0;
  const dueToday = item.dueInDays === 0;
  const due = overdue
    ? dueLabel(item.dueInDays, today ?? new Date(0))
    : dueToday
      ? (item.dueTime ?? (when === "tonight" ? "Tonight" : "Today"))
      : today
        ? dueLabel(item.dueInDays, today)
        : "";

  const meta = [
    item.course,
    item.estimateMin ? `about ${formatDuration(item.estimateMin)}` : null,
    item.note ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-center gap-3 px-3.5 py-[7px] pointer-coarse:py-2.5">
      <CheckCircle checked={done} hot={overdue} label={item.title} onToggle={onToggle} />
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-[13.5px] pointer-coarse:text-[15px]", done && "text-ink-3 line-through")}>
          {item.title}
        </div>
        <div className="mt-0.5 flex items-center gap-[7px] text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
          <span className="shrink-0 rounded-[3px] border border-line-strong px-1 py-0.5 text-[9px] leading-none font-semibold tracking-[0.09em]">
            {item.courseCode}
          </span>
          <span className="truncate">{meta}</span>
        </div>
      </div>
      {done ? (
        <span className="shrink-0 text-[12px] text-ink-3">Done</span>
      ) : overdue ? (
        <span className="shrink-0 rounded-[3px] bg-gold px-[7px] py-[3px] text-[10px] leading-tight font-semibold tracking-[0.07em] whitespace-nowrap text-black uppercase">
          {due}
        </span>
      ) : (
        <span className={cn("shrink-0 text-[12px] whitespace-nowrap tabular pointer-coarse:text-[13px]", dueToday ? "text-ink" : "text-ink-3")}>
          {due}
        </span>
      )}
    </li>
  );
}

/** A round checkbox. The visible circle is small; the touch target around it is not. */
function CheckCircle({
  checked,
  hot = false,
  label,
  onToggle,
}: {
  checked: boolean;
  hot?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="group -m-3 grid size-10 shrink-0 place-items-center rounded-full outline-none pointer-coarse:size-11"
    >
      <span
        className={cn(
          "grid size-4 place-items-center rounded-full border-[1.5px] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-gold/60 pointer-coarse:size-5",
          checked ? "border-gold bg-gold text-black" : hot ? "border-gold" : "border-ink-4 group-hover:border-ink-2",
        )}
      >
        {checked && <Check className="size-2.5 pointer-coarse:size-3" strokeWidth={3.5} />}
      </span>
    </button>
  );
}

function Card({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border border-line bg-panel">
      <header className="flex h-10 items-center gap-2 border-b border-line px-3.5">
        <h2 className="font-display text-[17px] leading-none font-medium">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-20 min-w-0 flex-col justify-center rounded-lg border border-line bg-panel px-3.5 py-[11px]">
      <div className="label-caps mb-1.5 text-[9.5px] text-ink-3">{label}</div>
      {children}
    </div>
  );
}

function StatValue({ unit, children }: { unit?: string; children: React.ReactNode }) {
  return (
    <div className="truncate font-display text-[29px] leading-[1.02] font-medium tabular">
      {children}
      {unit && <small className="ml-[5px] font-sans text-[12.5px] font-normal text-ink-2">{unit}</small>}
    </div>
  );
}

function StatNote({ children }: { children: React.ReactNode }) {
  return <div className="mt-[5px] truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{children}</div>;
}

function Meter({ value, className }: { value: number; className?: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn("h-[3px] overflow-hidden rounded-full bg-[#272727]", className)}
    >
      <div className="h-full rounded-full bg-gold" style={{ width: `${percent}%` }} />
    </div>
  );
}

function Ring({ value }: { value: number }) {
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.min(1, Math.max(0, value)) * circumference;
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="hidden shrink-0 @[330px]:block" aria-hidden="true">
      <circle cx="23" cy="23" r={radius} fill="none" stroke="#272727" strokeWidth="3" />
      <circle
        cx="23"
        cy="23"
        r={radius}
        fill="none"
        stroke="var(--gold)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${filled} ${circumference}`}
        transform="rotate(-90 23 23)"
      />
    </svg>
  );
}
