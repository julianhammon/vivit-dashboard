"use client";

import { useCallback, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/common/action-button";
import { AddFab } from "@/components/common/add-fab";
import { Skeleton } from "@/components/common/card";
import { ViewFrame } from "@/components/common/view-frame";
import { ItemChip, ItemRow } from "@/components/calendar/calendar-item";
import { DayDragProvider, useDayDrag } from "@/components/calendar/day-drag";
import { TestCountdowns } from "@/components/calendar/test-countdowns";
import { useAssignments, useUpdateAssignment } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import type { Assignment, Course } from "@/lib/data/types";
import { formatDuration, formatMonthYear, formatShortDate } from "@/lib/dates";
import { isOpen } from "@/lib/domain/attention";
import { countdownText, isTest, itemsByDay, minutesByDay, monthDays, testCountdowns, weekDays, type Day } from "@/lib/domain/calendar";
import { fromISODate, toISODate } from "@/lib/domain/local-date";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayTitle = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" });
const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short" });

function shift(date: string, days: number): string {
  const d = fromISODate(date);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

function weekLabel(days: string[]): string {
  const a = fromISODate(days[0]);
  const b = fromISODate(days[6]);
  const left = `${shortMonth.format(a)} ${a.getDate()}`;
  const right = a.getMonth() === b.getMonth() ? `${b.getDate()}` : `${shortMonth.format(b)} ${b.getDate()}`;
  return `${left} – ${right}, ${b.getFullYear()}`;
}

/** Assignments and tests on a month or a week, with drag to reschedule and a countdown to every test. */
export function CalendarView() {
  const now = useNow();
  const assignments = useAssignments();
  const courses = useCourses();
  const view = useUI((s) => s.calendarView);
  const setView = useUI((s) => s.setCalendarView);
  const openEditor = useUI((s) => s.openEditor);
  const update = useUpdateAssignment();
  // A date inside the month or week being shown; null means the one with today.
  const [focus, setFocus] = useState<string | null>(null);
  // The day whose list shows under the month.
  const [picked, setPicked] = useState<string | null>(null);

  const move = useCallback(
    (item: Assignment, date: string) => {
      const from = item.due_date;
      update.mutate({ id: item.id, patch: { due_date: date } });
      toast(`Moved “${item.title}” to ${formatShortDate(fromISODate(date))}`, {
        action: { label: "Undo", onClick: () => update.mutate({ id: item.id, patch: { due_date: from } }) },
      });
    },
    [update],
  );

  const today = now ? toISODate(now) : null;
  const shown = focus ?? today;
  const items = assignments.data ?? [];
  const courseById = new Map((courses.data ?? []).map((c) => [c.id, c]));

  if (!now || !today || !shown || assignments.isPending) {
    return (
      <ViewFrame view="calendar">
        <Skeleton className="mt-10 h-[420px]" />
      </ViewFrame>
    );
  }

  const anchor = fromISODate(shown);
  const days: Day[] = view === "month" ? monthDays(anchor.getFullYear(), anchor.getMonth()) : weekDays(anchor).map((date) => ({ date, inMonth: true }));
  const dates = days.map((d) => d.date);
  const byDay = itemsByDay(items, dates);
  const showsToday = dates.includes(today) && (view === "week" || days.find((d) => d.date === today)?.inMonth);
  const day = picked && dates.includes(picked) ? picked : showsToday ? today : (days.find((d) => d.inMonth)?.date ?? dates[0]);

  const inRange = days.filter((d) => d.inMonth).flatMap((d) => (byDay.get(d.date) ?? []).filter(isOpen));
  const minutes = [...minutesByDay(byDay).entries()].filter(([date]) => view === "week" || days.find((d) => d.date === date)?.inMonth).reduce((sum, [, m]) => sum + m, 0);
  const next = testCountdowns(items, now).find((c) => c.days >= 0);
  const span = view === "month" ? `in ${formatMonthYear(anchor).split(" ")[0]}` : "this week";

  function step(direction: number) {
    if (view === "month") setFocus(toISODate(new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1)));
    else setFocus(shift(shown as string, 7 * direction));
    setPicked(null);
  }

  return (
    <ViewFrame
      view="calendar"
      actions={
        <ActionButton tone="gold" onClick={() => openEditor({ date: day })}>
          <Plus />
          Add
        </ActionButton>
      }
    >
      <DayDragProvider onDrop={move}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
          <p className="label-caps text-[10.5px] text-gold">{view === "month" ? formatMonthYear(anchor) : weekLabel(dates)}</p>
          <div className="ml-auto flex items-center gap-1">
            {!showsToday && (
              <button
                type="button"
                onClick={() => {
                  setFocus(null);
                  setPicked(null);
                }}
                className="h-7 rounded px-2 text-[12px] text-ink-2 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:h-9 pointer-coarse:text-[13px]"
              >
                Today
              </button>
            )}
            <button type="button" aria-label={view === "month" ? "Previous month" : "Previous week"} onClick={() => step(-1)} className={arrow}>
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" aria-label={view === "month" ? "Next month" : "Next week"} onClick={() => step(1)} className={arrow}>
              <ChevronRight className="size-4" />
            </button>
            <div role="radiogroup" aria-label="Calendar view" className="ml-1 flex rounded-md border border-line-strong p-0.5">
              {(["month", "week"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  onClick={() => {
                    setView(v);
                    setPicked(null);
                  }}
                  className={cn(
                    "h-7 rounded-[4px] px-2.5 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:h-8 pointer-coarse:px-3 pointer-coarse:text-[13px]",
                    view === v ? "bg-hover font-medium text-ink" : "text-ink-3 hover:text-ink",
                  )}
                >
                  {v === "month" ? "Month" : "Week"}
                </button>
              ))}
            </div>
          </div>
        </div>
        <h1 className="mt-2 font-display text-[34px] leading-[1.08] font-semibold md:text-[38px]">Calendar</h1>
        <p className="mt-2 text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">
          {inRange.length === 0 ? (
            <>Nothing due {span}.</>
          ) : (
            <>
              <b className="font-medium text-ink">
                {inRange.length} {inRange.length === 1 ? "thing" : "things"} due {span}
              </b>
              , about {formatDuration(minutes)} of work.
            </>
          )}
          {next && <> Next test {next.days === 0 ? "today" : next.days === 1 ? "tomorrow" : countdownText(next.days).toLowerCase()}.</>}
        </p>

        <div className="mt-4 grid grid-cols-1 items-start gap-3.5 @[1000px]:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            {view === "month" ? (
              <>
                <MonthGrid days={days} byDay={byDay} today={today} picked={day} onPick={setPicked} />
                <DayList date={day} items={byDay.get(day) ?? []} today={today} courseById={courseById} onAdd={() => openEditor({ date: day })} />
              </>
            ) : (
              <WeekGrid dates={dates} byDay={byDay} today={today} courseById={courseById} onAdd={(date) => openEditor({ date })} />
            )}
            <p className="mt-2 px-0.5 text-[11.5px] text-ink-4 pointer-coarse:text-[12.5px]">
              Drag anything to another day to move it. With a finger, hold it for a moment first.
            </p>
          </div>
          <TestCountdowns items={items} courseById={courseById} now={now} />
        </div>
      </DayDragProvider>

      <AddFab onClick={() => openEditor({ date: day })} />
    </ViewFrame>
  );
}

const arrow =
  "grid size-7 place-items-center rounded text-ink-2 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:size-9";

function MonthGrid({
  days,
  byDay,
  today,
  picked,
  onPick,
}: {
  days: Day[];
  byDay: Map<string, Assignment[]>;
  today: string;
  picked: string;
  onPick: (date: string) => void;
}) {
  const drag = useDayDrag();
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-panel">
      <div className="grid grid-cols-7 border-b border-line">
        {WEEKDAYS.map((name) => (
          <div key={name} className="label-caps px-2 py-1.5 text-center text-[9px] text-ink-3 @[640px]:text-left">
            {name}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const list = byDay.get(d.date) ?? [];
          const isToday = d.date === today;
          const isPicked = d.date === picked;
          const label = `${dayTitle.format(fromISODate(d.date))}${list.length ? `, ${list.length} due` : ""}`;
          return (
            <div
              key={d.date}
              data-drop-date={d.date}
              onClick={() => onPick(d.date)}
              className={cn(
                "relative flex min-h-[54px] cursor-pointer flex-col border-line transition-colors @[640px]:min-h-[108px]",
                i % 7 !== 6 && "border-r",
                i < days.length - 7 && "border-b",
                !d.inMonth && "bg-black/50",
                isPicked && "bg-hover",
                drag.over === d.date && "bg-gold-soft outline-1 -outline-offset-1 outline-gold-line",
              )}
            >
              <button
                type="button"
                aria-label={label}
                aria-pressed={isPicked}
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(d.date);
                }}
                className={cn(
                  "m-1 grid size-7 shrink-0 place-items-center self-center rounded-full text-[12.5px] tabular outline-none focus-visible:ring-2 focus-visible:ring-gold/60 @[640px]:self-start",
                  isToday ? "bg-gold font-semibold text-black" : d.inMonth ? "text-ink-2" : "text-ink-4",
                )}
              >
                {Number(d.date.slice(8))}
              </button>
              <div className="hidden space-y-1 px-1 pb-1 @[640px]:block">
                {list.slice(0, 3).map((item) => (
                  <ItemChip key={item.id} item={item} today={today} />
                ))}
                {list.length > 3 && <span className="block px-1.5 text-[11px] text-ink-3">+{list.length - 3} more</span>}
              </div>
              <div className="flex justify-center gap-[3px] pb-1.5 @[640px]:hidden" aria-hidden="true">
                {list.slice(0, 3).map((item) => (
                  <span key={item.id} className={cn("size-[5px] rounded-full", isTest(item) ? "bg-gold" : item.status === "done" ? "bg-ink-4" : "bg-ink-2")} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DayList({
  date,
  items,
  today,
  courseById,
  onAdd,
}: {
  date: string;
  items: Assignment[];
  today: string;
  courseById: Map<string, Course>;
  onAdd: () => void;
}) {
  const drag = useDayDrag();
  return (
    <section
      aria-label={`Due ${dayTitle.format(fromISODate(date))}`}
      data-drop-date={date}
      className={cn("mt-3 rounded-lg border border-line bg-panel", drag.over === date && "border-gold-line bg-gold-soft")}
    >
      <header className="flex h-10 items-center gap-2 border-b border-line pr-1.5 pl-3.5">
        <h2 className="text-[14.5px] font-semibold">{date === today ? `Today, ${dayTitle.format(fromISODate(date)).split(", ")[1]}` : dayTitle.format(fromISODate(date))}</h2>
        {items.length > 0 && <span className="text-[11.5px] text-ink-3">{items.length} due</span>}
        <button
          type="button"
          onClick={onAdd}
          className="ml-auto flex h-7 items-center gap-1 rounded px-2 text-[12.5px] text-ink-2 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:h-9 pointer-coarse:text-[13.5px]"
        >
          <Plus className="size-3.5" /> Add
        </button>
      </header>
      <div className="space-y-1.5 p-2.5">
        {items.length === 0 ? (
          <p className="px-1 py-1.5 text-[13px] text-ink-3 pointer-coarse:text-[14px]">Nothing due. Add something, or drag it here.</p>
        ) : (
          items.map((item) => <ItemRow key={item.id} item={item} course={item.course_id ? courseById.get(item.course_id) : undefined} today={today} />)
        )}
      </div>
    </section>
  );
}

function WeekGrid({
  dates,
  byDay,
  today,
  courseById,
  onAdd,
}: {
  dates: string[];
  byDay: Map<string, Assignment[]>;
  today: string;
  courseById: Map<string, Course>;
  onAdd: (date: string) => void;
}) {
  const drag = useDayDrag();
  const minutes = minutesByDay(byDay);
  return (
    <div className="grid grid-cols-1 gap-2 @[740px]:grid-cols-7 @[740px]:gap-1.5">
      {dates.map((date) => {
        const list = byDay.get(date) ?? [];
        const isToday = date === today;
        const d = fromISODate(date);
        const planned = minutes.get(date) ?? 0;
        return (
          <section
            key={date}
            data-drop-date={date}
            aria-label={`${dayTitle.format(d)}${list.length ? `, ${list.length} due` : ""}`}
            className={cn(
              "flex flex-col rounded-lg border bg-panel @[740px]:min-h-[360px]",
              isToday ? "border-gold-line" : "border-line",
              drag.over === date && "border-gold bg-gold-soft",
            )}
          >
            <header className="flex flex-wrap items-center gap-x-2 py-1.5 pr-1 pl-2.5">
              <span className={cn("label-caps text-[9.5px]", isToday ? "text-gold" : "text-ink-3")}>{WEEKDAYS[d.getDay()]}</span>
              <span className={cn("text-[16px] font-semibold tabular", isToday ? "text-gold" : "text-ink")}>{d.getDate()}</span>
              <button
                type="button"
                onClick={() => onAdd(date)}
                aria-label={`Add something due ${dayTitle.format(d)}`}
                className="order-last ml-auto grid size-7 place-items-center rounded text-ink-4 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60 @[740px]:order-none pointer-coarse:size-9"
              >
                <Plus className="size-3.5" />
              </button>
              {planned > 0 && <span className="text-[11px] text-ink-3 tabular @[740px]:w-full">{formatDuration(planned)}</span>}
            </header>
            {list.length > 0 && (
              <div className="flex-1 space-y-1.5 px-1.5 pb-1.5">
                {list.map((item) => (
                  <div key={item.id}>
                    <div className="@[740px]:hidden">
                      <ItemRow item={item} course={item.course_id ? courseById.get(item.course_id) : undefined} today={today} />
                    </div>
                    <div className="hidden @[740px]:block">
                      <ItemRow item={item} course={item.course_id ? courseById.get(item.course_id) : undefined} today={today} card />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
