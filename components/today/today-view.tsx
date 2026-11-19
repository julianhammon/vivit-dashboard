"use client";

import { useMemo } from "react";
import { Plus, RotateCcw, Sparkles } from "lucide-react";
import { ActionButton } from "@/components/common/action-button";
import { AddFab } from "@/components/common/add-fab";
import { Card, GroupLabel, Skeleton } from "@/components/common/card";
import { ViewFrame } from "@/components/common/view-frame";
import { useHabitProgress } from "@/components/habits/habit-progress";
import { AssignmentRow } from "@/components/homework/assignment-row";
import { GoalsTodayCard } from "@/components/today/goals-card";
import { HabitsCard } from "@/components/today/habits-card";
import { LifeRow } from "@/components/today/life-row";
import { XpTodayCard } from "@/components/today/xp-card";
import { upcomingTests } from "@/components/study/summary";
import { useAssistant } from "@/lib/assistant/store";
import { useAssignments } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import { useCards, useDecks, useFocusSessions, useReviews } from "@/lib/data/study";
import { useProfile } from "@/lib/data/profile";
import { addDays, formatDuration, formatLongDate, formatShortDate, greeting, startOfDay, todayOrTonight, weekdayInitial, weekdayName } from "@/lib/dates";
import { DEFAULT_ESTIMATE_MIN, attention, estimateOf, nextTest, workload } from "@/lib/domain/attention";
import { focusedMinutes } from "@/lib/domain/focus";
import { streaksAtRisk } from "@/lib/domain/habits";
import { isDue, mastery, percent } from "@/lib/domain/srs";
import { AT_RISK_DAYS, testsAtRisk } from "@/lib/domain/study";
import { daysBetween, formatTimeOfDay, fromISODate, toISODate } from "@/lib/domain/local-date";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const COUNT = ["Nothing needs", "One thing needs", "Two things need", "Three things need", "Four things need", "Five things need"];

/** The Life Hub home screen: what needs you now, and the week ahead. */
export function TodayView() {
  const now = useNow();
  const profile = useProfile();
  const assignments = useAssignments();
  const courses = useCourses();
  const openEditor = useUI((s) => s.openEditor);
  const openReview = useUI((s) => s.openReview);
  const showAssistant = useUI((s) => s.showAssistant);
  const decks = useDecks();
  const cards = useCards();
  const focus = useFocusSessions();
  const reviews = useReviews();
  const ask = useAssistant((s) => s.ask);

  const today = useMemo(() => (now ? startOfDay(now) : null), [now]);
  // Streaks that break if today is missed: the Life group of Needs attention.
  const life = streaksAtRisk(useHabitProgress(today).progress);

  const items = assignments.data ?? [];
  const courseById = new Map((courses.data ?? []).map((c) => [c.id, c]));
  const ready = Boolean(now) && !assignments.isPending;
  const groups = now ? attention(items, now) : null;
  const when = now ? todayOrTonight(now.getHours()) : "today";
  const firstName = profile.data?.display_name?.split(" ")[0] ?? null;

  const dueNow = groups ? [...groups.overdue, ...groups.today] : [];
  const estimate = estimateOf(dueNow);
  const doneToday = groups?.doneToday.length ?? 0;
  const totalToday = doneToday + dueNow.length;
  const nextTimed = groups?.today.find((a) => a.due_time);
  const attentionCount = groups ? groups.overdue.length + groups.today.length + groups.upcoming.length + life.length : 0;

  // How well each test coming up is known, from its decks' cards, and the ones at risk.
  const allCards = cards.data ?? [];
  const testCards = (testId: string) => {
    const deckIds = new Set((decks.data ?? []).filter((d) => d.assignment_id === testId).map((d) => d.id));
    return { deckIds, own: allCards.filter((c) => deckIds.has(c.deck_id)) };
  };
  const atRisk = new Map(
    today && now
      ? testsAtRisk(
          upcomingTests(items, today, AT_RISK_DAYS).map(({ test, days }) => {
            const { deckIds, own } = testCards(test.id);
            const studied =
              (focus.data ?? []).some((s) => (s.assignment_id === test.id || (s.deck_id !== null && deckIds.has(s.deck_id))) && focusedMinutes(s, now) > 0) ||
              (reviews.data ?? []).some((r) => deckIds.has(r.deck_id));
            return { id: test.id, days, cards: own.length, mastery: mastery(own, now), studied };
          }),
        ).map((r) => [r.id, r.reason])
      : [],
  );
  // A test due today stays under Today; one later in the week moves from Coming up to At risk.
  const riskRows = (groups?.upcoming ?? []).filter((a) => atRisk.has(a.id));
  const comingUp = (groups?.upcoming ?? []).filter((a) => !atRisk.has(a.id));
  const dueCards = now ? allCards.filter((c) => isDue(c, now)).length : 0;

  const load = now ? workload(items, now) : [];
  const maxLoad = Math.max(...load, 1);
  const heaviest = load.reduce((best, minutes, i) => (minutes > load[best] ? i : best), 0);
  const test = now ? nextTest(items, now) : null;
  const testDays = test && now ? daysBetween(now, fromISODate(test.due_date as string)) : 0;

  let lede: React.ReactNode = " ";
  if (ready && groups) {
    if (dueNow.length === 0) {
      const next = groups.upcoming[0];
      lede = (
        <>
          <b className="font-medium text-ink">Nothing needs you {when}.</b>
          {next && today && <> Next up: {next.title}, {formatShortDate(fromISODate(next.due_date as string))}.</>}
        </>
      );
    } else {
      lede = (
        <>
          <b className="font-medium text-ink">
            {COUNT[dueNow.length] ?? `${dueNow.length} things need`} you {when}
          </b>
          {estimate.minutes > 0 && <>, about {formatDuration(estimate.minutes)} of work</>}
          {estimate.missing > 0 && estimate.minutes > 0 && <> plus {estimate.missing} without an estimate</>}.
        </>
      );
    }
  }

  return (
    <ViewFrame
      view="today"
      actions={
        <>
          <ActionButton
            onClick={() => {
              showAssistant();
              ask({ text: when === "tonight" ? "Plan my evening." : "Plan my day." });
            }}
          >
            <Sparkles />
            {when === "tonight" ? "Plan my evening" : "Plan my day"}
          </ActionButton>
          <ActionButton tone="gold" onClick={() => openEditor()}>
            <Plus />
            Add assignment
          </ActionButton>
        </>
      }
    >
      <p className="label-caps min-h-[13px] text-[10.5px] tracking-[0.17em] text-gold">{now ? formatLongDate(now) : " "}</p>
      <h1 className="mt-2 min-h-[37px] font-display text-[34px] leading-[1.08] font-medium md:min-h-[41px] md:text-[38px]">
        {now ? greeting(now.getHours(), firstName) : " "}
      </h1>
      <p className="mt-2 min-h-[21px] text-[14.5px] text-ink-2 pointer-coarse:text-[15.5px]">{lede}</p>

      {!ready ? (
        <LoadingState />
      ) : assignments.isError ? (
        <Card title="Could not load" className="mt-5">
          <p className="px-3.5 py-3 text-[13.5px] text-ink-2">Check the connection, then pull down or switch back to the app to try again.</p>
        </Card>
      ) : items.length === 0 ? (
        <>
          <Welcome name={firstName} onAdd={() => openEditor()} />
          {now && today && (
            <div className="mt-3 grid grid-cols-1 items-start gap-3.5 @[700px]:grid-cols-2">
              <HabitsCard today={today} />
              <GoalsTodayCard now={now} />
              <XpTodayCard now={now} />
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mt-[18px] grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
            <Stat label="Today">
              <div className="flex items-center gap-3">
                <Ring value={totalToday === 0 ? 1 : doneToday / totalToday} />
                <div className="min-w-0">
                  <StatValue unit={totalToday === 0 ? undefined : `of ${totalToday} done`}>{totalToday === 0 ? "—" : doneToday}</StatValue>
                  <StatNote>{totalToday === 0 ? "Nothing due" : dueNow.length === 0 ? "All done" : `${dueNow.length} left ${when}`}</StatNote>
                </div>
              </div>
            </Stat>
            <Stat label="Due today">
              <StatValue>{groups?.today.length ?? 0}</StatValue>
              <StatNote>
                {nextTimed?.due_time
                  ? `${courseById.get(nextTimed.course_id ?? "")?.name ?? nextTimed.title} at ${formatTimeOfDay(nextTimed.due_time)}`
                  : groups?.today.length
                    ? `By the end of ${when === "tonight" ? "tonight" : "the day"}`
                    : "Nothing else today"}
              </StatNote>
            </Stat>
            <Stat label="Overdue">
              <StatValue hot={(groups?.overdue.length ?? 0) > 0}>{groups?.overdue.length ?? 0}</StatValue>
              <StatNote>{groups?.overdue[0] ? `Oldest: ${groups.overdue[0].title}` : "Nothing late"}</StatNote>
            </Stat>
            <Stat label="Next 7 days">
              <StatValue unit="due">{groups?.upcoming.length ?? 0}</StatValue>
              <StatNote>
                {load.slice(1).some((m) => m > 0) ? `About ${formatDuration(load.slice(1).reduce((a, b) => a + b, 0))} planned` : "A clear week"}
              </StatNote>
            </Stat>
          </div>

          <div className="mt-3 grid grid-cols-1 items-start gap-3.5 @[700px]:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
            <Card
              title="Needs attention"
              aside={
                attentionCount > 0 && (
                  <span className="rounded-full bg-gold px-1.5 py-0.5 text-[10.5px] leading-tight font-semibold text-black tabular">
                    {attentionCount}
                  </span>
                )
              }
            >
              {attentionCount === 0 ? (
                <p className="px-3.5 py-3 text-[13.5px] text-ink-2">Nothing due in the next week.</p>
              ) : (
                <div className="pb-1.5">
                  {[
                    { key: "overdue", label: "Overdue", hot: true, rows: groups?.overdue ?? [] },
                    { key: "today", label: when === "tonight" ? "Tonight" : "Today", hot: false, rows: groups?.today ?? [] },
                    { key: "at-risk", label: "At risk", hot: true, rows: riskRows },
                    { key: "upcoming", label: "Coming up", hot: false, rows: comingUp },
                  ]
                    .filter((g) => g.rows.length > 0)
                    .map((group) => (
                      <div key={group.key}>
                        <GroupLabel hot={group.hot}>
                          {group.label} · {group.rows.length}
                        </GroupLabel>
                        <ul>
                          {group.rows.map((item) => (
                            <AssignmentRow key={item.id} item={item} course={courseById.get(item.course_id ?? "")} now={now} reason={atRisk.get(item.id)} />
                          ))}
                        </ul>
                      </div>
                    ))}
                  {life.length > 0 && today && (
                    <div>
                      <GroupLabel>Life · {life.length}</GroupLabel>
                      <ul>
                        {life.map((item) => (
                          <LifeRow key={item.habit.id} item={item} date={toISODate(today)} />
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </Card>

            <div className="flex min-w-0 flex-col gap-3">
              <Card title="Next 7 days" aside={<span className="ml-auto text-[11.5px] text-ink-3">Workload by day</span>}>
                <div className="grid grid-cols-7 gap-2 px-4 pt-3 pb-1.5">
                  {load.map((minutes, i) => {
                    const date = today ? addDays(today, i) : null;
                    return (
                      <div key={i} className="flex flex-col items-center gap-0.5" title={`${formatDuration(minutes)} planned`}>
                        <div className="mb-[5px] flex h-10 w-full items-end justify-center">
                          <div
                            className={cn("w-full max-w-5 rounded-t-[2px]", i === 0 ? "bg-gold" : "bg-[#2c2c2c]")}
                            style={{ height: Math.max(2, Math.round((minutes / maxLoad) * 40)) }}
                          />
                        </div>
                        <span className={cn("text-[9.5px] font-semibold tracking-[0.08em]", i === 0 ? "text-gold" : "text-ink-4")}>
                          {date ? weekdayInitial(date) : " "}
                        </span>
                        <span className={cn("text-[11.5px] tabular", i === 0 ? "text-gold" : "text-ink-3")}>{date ? date.getDate() : " "}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="px-3.5 pt-0.5 pb-3 text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
                  {load.every((m) => m === 0) ? (
                    "Nothing planned this week."
                  ) : (
                    <>
                      Heaviest day: <b className="font-medium text-ink-2">{heaviest === 0 ? "today" : today ? weekdayName(addDays(today, heaviest)) : ""}</b>,
                      about {formatDuration(load[heaviest])}. Items without an estimate count as {DEFAULT_ESTIMATE_MIN} min.
                    </>
                  )}
                </p>
              </Card>

              <Card
                title="Next test"
                aside={test?.due_date && <span className="ml-auto text-[11.5px] text-ink-3">{formatShortDate(fromISODate(test.due_date))}</span>}
              >
                {test ? (
                  <button
                    type="button"
                    onClick={() => openEditor({ id: test.id })}
                    className="flex w-full items-center gap-3.5 px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:ring-inset"
                  >
                    <div className="w-[60px] shrink-0 border-r border-line pr-3.5 text-center">
                      <b className="block font-display text-[38px] leading-[0.95] font-medium text-gold">{testDays}</b>
                      <span className="label-caps text-[9.5px] text-ink-3">{testDays === 1 ? "day" : "days"}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-display text-[17px] leading-[1.15] font-medium">{test.title}</div>
                      <div className="mt-0.5 truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">
                        {[
                          courseById.get(test.course_id ?? "")?.name,
                          test.kind === "quiz" ? "Quiz" : "Test",
                          testDays === 0 ? "today" : null,
                          now && testCards(test.id).own.length ? `${percent(mastery(testCards(test.id).own, now))} known` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                  </button>
                ) : (
                  <p className="px-3.5 py-3 text-[13px] text-ink-3 pointer-coarse:text-[14px]">
                    No tests coming up. Add one and set its type to Test or Quiz.
                  </p>
                )}
              </Card>

              {dueCards > 0 && (
                <Card title="Flashcards" aside={<span className="ml-auto text-[11.5px] text-ink-3 tabular">{dueCards} due</span>}>
                  <div className="flex items-center gap-3 px-3.5 py-3" data-review-today>
                    <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink-2 pointer-coarse:text-[14px]">
                      {dueCards === 1 ? "1 card is" : `${dueCards} cards are`} due for review.
                    </p>
                    <ActionButton tone="gold" onClick={() => openReview(null)}>
                      <RotateCcw />
                      Review
                    </ActionButton>
                  </div>
                </Card>
              )}
              {today && <HabitsCard today={today} />}
              {now && <GoalsTodayCard now={now} />}
              {now && <XpTodayCard now={now} />}
            </div>
          </div>
        </>
      )}

      <AddFab />
    </ViewFrame>
  );
}

function LoadingState() {
  return (
    <div className="mt-[18px] space-y-3">
      <div className="grid grid-cols-2 gap-3 @[640px]:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

function Welcome({ name, onAdd }: { name: string | null; onAdd: () => void }) {
  return (
    <section className="mt-6 rounded-lg border border-line bg-panel px-5 py-8 md:px-8">
      <p className="label-caps text-gold">Getting started</p>
      <h2 className="mt-2 font-display text-[26px] leading-tight font-medium">{name ? `You are all set, ${name}.` : "You are all set."}</h2>
      <p className="mt-2 max-w-[460px] text-[14.5px] leading-relaxed text-ink-2">
        Add what is due and this page starts working for you: what needs you tonight, what is overdue, and how heavy the week looks.
      </p>
      <p className="mt-4 text-[13px] text-ink-3">Try typing one of these:</p>
      <ul className="mt-1.5 space-y-1 text-[14px] text-ink-2">
        <li>“chem lab due friday 5pm”</li>
        <li>“bio test next thursday”</li>
        <li>“read act 2 tonight 30 min”</li>
      </ul>
      <button
        type="button"
        onClick={onAdd}
        className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-md bg-gold px-4 text-[14px] font-medium text-black outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white/70 pointer-coarse:h-12 pointer-coarse:text-[15px]"
      >
        <Plus className="size-4" strokeWidth={2} />
        Add your first assignment
      </button>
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

function StatValue({ unit, hot = false, children }: { unit?: string; hot?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("truncate font-display text-[29px] leading-[1.02] font-medium tabular", hot && "text-gold")}>
      {children}
      {unit && <small className="ml-[5px] font-sans text-[12.5px] font-normal text-ink-2">{unit}</small>}
    </div>
  );
}

function StatNote({ children }: { children: React.ReactNode }) {
  return <div className="mt-[5px] truncate text-[11.5px] text-ink-3 pointer-coarse:text-[12.5px]">{children}</div>;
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
