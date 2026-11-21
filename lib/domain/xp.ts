// Campus XP, personal: points for the work put in, a level on a gentle curve,
// badges for milestones and three challenges a week. All of it is worked out
// on the device from what the student has done, and none of it is stored:
// take back a finished assignment and its XP goes with it. Effort only;
// grades never count.

import { focusedMinutes } from "@/lib/domain/focus";

// ── Points ────────────────────────────────────────────────────────────────

export type XpSource = "homework" | "study" | "focus" | "habits" | "workouts" | "sleep" | "goals" | "badges";

/** What each thing is worth. */
export const POINTS = {
  homework: 20,
  onTime: 10,
  card: 2,
  quizQuestion: 2,
  focusMinute: 1,
  habit: 10,
  workout: 40,
  sleep: 5,
  goalStep: 25,
  goalReached: 200,
  badge: 50,
} as const;

export const SOURCES: XpSource[] = ["homework", "study", "focus", "habits", "workouts", "sleep", "goals", "badges"];

export const SOURCE_LABEL: Record<XpSource, string> = {
  homework: "Homework",
  study: "Flashcards and quizzes",
  focus: "Focus",
  habits: "Habits",
  workouts: "Workouts",
  sleep: "Sleep log",
  goals: "Goals",
  badges: "Badges and challenges",
};

/** The points, in words, for the page that explains them. */
export const XP_TABLE: { what: string; xp: string }[] = [
  { what: "Finish an assignment", xp: `${POINTS.homework}, or ${POINTS.homework + POINTS.onTime} on time` },
  { what: "Answer a flashcard", xp: `${POINTS.card}` },
  { what: "Answer a quiz question", xp: `${POINTS.quizQuestion}` },
  { what: "Focus", xp: `${POINTS.focusMinute} a minute` },
  { what: "Tick off a habit", xp: `${POINTS.habit}` },
  { what: "Finish a workout", xp: `${POINTS.workout}` },
  { what: "Log a night's sleep", xp: `${POINTS.sleep}` },
  { what: "Finish a goal step", xp: `${POINTS.goalStep}` },
  { what: "Reach a goal", xp: `${POINTS.goalReached}` },
  { what: "Earn a badge or finish a challenge", xp: `${POINTS.badge}` },
];

// ── Levels ────────────────────────────────────────────────────────────────

/** XP needed to reach a level: 0 for level 1, then 100, 300, 600, 1,000... each 100 more than the last. */
export function levelThreshold(level: number): number {
  return 50 * level * (level - 1);
}

export type Level = { level: number; into: number; needed: number; fraction: number; next: number };

export function levelFor(total: number): Level {
  let level = 1;
  while (levelThreshold(level + 1) <= total) level += 1;
  const into = total - levelThreshold(level);
  const needed = levelThreshold(level + 1) - levelThreshold(level);
  return { level, into, needed, fraction: into / needed, next: levelThreshold(level + 1) };
}

// ── Days and weeks ────────────────────────────────────────────────────────

/** A calendar day moved by some days: "2026-11-19" + 1 = "2026-11-20". */
export function shiftDay(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The Monday of the week a day is in. Weeks run Monday to Sunday. */
export function weekStart(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

/** Weeks since Monday 1 January 2024, to turn the challenges round each week. */
function weekNumber(monday: string): number {
  return Math.round((Date.parse(`${monday}T00:00:00Z`) - Date.parse("2024-01-01T00:00:00Z")) / (7 * 86_400_000));
}

/** Days in a row, ending today or yesterday (today is still open). */
export function streakOf(days: ReadonlySet<string>, today: string): number {
  let day = days.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (days.has(day)) {
    count += 1;
    day = shiftDay(day, -1);
  }
  return count;
}

/** The longest run of days in a row anywhere in a set. */
export function longestStreak(days: ReadonlySet<string>): number {
  let best = 0;
  for (const day of days) {
    if (days.has(shiftDay(day, -1))) continue;
    let run = 1;
    while (days.has(shiftDay(day, run))) run += 1;
    best = Math.max(best, run);
  }
  return best;
}

// ── What was done ─────────────────────────────────────────────────────────

export const MEASURES = [
  "homework_done",
  "homework_on_time",
  "cards_answered",
  "quiz_answers",
  "focus_minutes",
  "study_days",
  "habit_ticks",
  "workouts",
  "records",
  "sleep_nights",
  "goal_steps",
  "goals_reached",
  "decks",
] as const;

export type Measure = (typeof MEASURES)[number];
export type Activity = Record<Measure, number>;

export function noActivity(): Activity {
  return Object.fromEntries(MEASURES.map((m) => [m, 0])) as Activity;
}

function addInto(into: Activity, more: Activity): void {
  for (const m of MEASURES) into[m] += more[m];
}

/** The student's records, cut down to what XP needs. Each list holds only what still counts (not deleted, finished). */
export type XpInputs = {
  /** Finished assignments. */
  homework: { completed_at: string; due_date: string | null }[];
  /** When each flashcard answer was given. */
  reviews: string[];
  quizzes: { taken_at: string; total: number }[];
  /** Focus sessions (not breaks). */
  focus: { started_at: string; minutes: number; stopped_at: string | null }[];
  /** The day of each habit tick. */
  habitTicks: string[];
  /** Finished workouts, with the personal records each set. */
  workouts: { started_at: string; records: number }[];
  /** Nights of sleep logged, named by the day each began. */
  sleep: string[];
  /** When each goal step was done. */
  goalSteps: string[];
  /** When each goal was reached. */
  goalsReached: string[];
  /** When each flashcard deck was made. */
  decks: string[];
};

export const NO_INPUTS: XpInputs = { homework: [], reviews: [], quizzes: [], focus: [], habitTicks: [], workouts: [], sleep: [], goalSteps: [], goalsReached: [], decks: [] };

type DayLog = { activity: Activity; points: Record<XpSource, number> };

function emptyPoints(): Record<XpSource, number> {
  return Object.fromEntries(SOURCES.map((s) => [s, 0])) as Record<XpSource, number>;
}

/** What was done each day, and the XP it earned, up to today. Badges and challenges are added later. */
function dayLogs(inputs: XpInputs, now: Date, today: string, dayOf: (iso: string) => string): Map<string, DayLog> {
  const logs = new Map<string, DayLog>();
  const at = (day: string): DayLog | null => {
    if (day > today) return null; // nothing counts before it happens
    let log = logs.get(day);
    if (!log) {
      log = { activity: noActivity(), points: emptyPoints() };
      logs.set(day, log);
    }
    return log;
  };

  for (const h of inputs.homework) {
    const day = dayOf(h.completed_at);
    const log = at(day);
    if (!log) continue;
    const onTime = h.due_date === null || day <= h.due_date;
    log.activity.homework_done += 1;
    if (onTime) log.activity.homework_on_time += 1;
    log.points.homework += POINTS.homework + (onTime ? POINTS.onTime : 0);
  }
  for (const reviewed of inputs.reviews) {
    const log = at(dayOf(reviewed));
    if (!log) continue;
    log.activity.cards_answered += 1;
    log.points.study += POINTS.card;
  }
  for (const q of inputs.quizzes) {
    const log = at(dayOf(q.taken_at));
    if (!log) continue;
    log.activity.quiz_answers += q.total;
    log.points.study += POINTS.quizQuestion * q.total;
  }
  for (const s of inputs.focus) {
    const minutes = focusedMinutes({ ...s, kind: "focus" }, now);
    const log = minutes > 0 ? at(dayOf(s.started_at)) : null;
    if (!log) continue;
    log.activity.focus_minutes += minutes;
    log.points.focus += POINTS.focusMinute * minutes;
  }
  for (const day of inputs.habitTicks) {
    const log = at(day);
    if (!log) continue;
    log.activity.habit_ticks += 1;
    log.points.habits += POINTS.habit;
  }
  for (const w of inputs.workouts) {
    const log = at(dayOf(w.started_at));
    if (!log) continue;
    log.activity.workouts += 1;
    log.activity.records += w.records;
    log.points.workouts += POINTS.workout;
  }
  for (const night of inputs.sleep) {
    const log = at(night);
    if (!log) continue;
    log.activity.sleep_nights += 1;
    log.points.sleep += POINTS.sleep;
  }
  for (const done of inputs.goalSteps) {
    const log = at(dayOf(done));
    if (!log) continue;
    log.activity.goal_steps += 1;
    log.points.goals += POINTS.goalStep;
  }
  for (const reached of inputs.goalsReached) {
    const log = at(dayOf(reached));
    if (!log) continue;
    log.activity.goals_reached += 1;
    log.points.goals += POINTS.goalReached;
  }
  for (const made of inputs.decks) {
    const log = at(dayOf(made));
    if (log) log.activity.decks += 1;
  }
  // A study day is any day with flashcards, a quiz or focus.
  for (const log of logs.values()) {
    const a = log.activity;
    if (a.cards_answered > 0 || a.quiz_answers > 0 || a.focus_minutes > 0) a.study_days = 1;
  }
  return logs;
}

// ── Weekly challenges ─────────────────────────────────────────────────────

export type ChallengeMeasure = "homework_on_time" | "cards_answered" | "quiz_answers" | "focus_minutes" | "study_days" | "habit_ticks" | "workouts" | "sleep_nights" | "goal_steps";

type ChallengeRule = { area: "school" | "study" | "life"; floor: number; step: number; cap: number; title: (n: number) => string; hint: string };

function hours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hText = h === 1 ? "1 hour" : `${h} hours`;
  if (h === 0) return `${m} minutes`;
  return m ? `${hText} ${m} minutes` : hText;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** Each challenge's smallest and largest target, the step targets round to, and its words. */
export const CHALLENGE_RULES: Record<ChallengeMeasure, ChallengeRule> = {
  homework_on_time: { area: "school", floor: 2, step: 1, cap: 25, title: (n) => `Finish ${plural(n, "assignment")} on time`, hint: "By the day each one is due." },
  cards_answered: { area: "study", floor: 50, step: 25, cap: 1000, title: (n) => `Answer ${plural(n, "flashcard")}`, hint: "Any deck, in a review." },
  quiz_answers: { area: "study", floor: 20, step: 10, cap: 400, title: (n) => `Answer ${plural(n, "quiz question")}`, hint: "Right or wrong, every answer counts." },
  focus_minutes: { area: "study", floor: 60, step: 15, cap: 900, title: (n) => `Focus for ${hours(n)}`, hint: "With the focus timer in Study." },
  study_days: { area: "study", floor: 3, step: 1, cap: 7, title: (n) => `Study on ${plural(n, "day")}`, hint: "Flashcards, a quiz or a focus session." },
  habit_ticks: { area: "life", floor: 5, step: 1, cap: 70, title: (n) => `Tick off ${plural(n, "habit")}`, hint: "Any of your habits." },
  workouts: { area: "life", floor: 2, step: 1, cap: 7, title: (n) => (n === 1 ? "Work out once" : `Work out ${n} times`), hint: "Finish a workout to count it." },
  sleep_nights: { area: "life", floor: 3, step: 1, cap: 7, title: (n) => `Log sleep on ${plural(n, "night")}`, hint: "In Level Up, the morning after." },
  goal_steps: { area: "life", floor: 2, step: 1, cap: 20, title: (n) => `Finish ${plural(n, "goal step")}`, hint: "Steps on any of your goals." },
};

const STUDY: ChallengeMeasure[] = ["cards_answered", "quiz_answers", "focus_minutes", "study_days"];
const LIFE: ChallengeMeasure[] = ["habit_ticks", "workouts", "sleep_nights", "goal_steps"];

/** How many weeks back a week's challenges look. */
export const CHALLENGE_LOOKBACK = 4;

export type Challenge = { key: string; measure: ChallengeMeasure; area: ChallengeRule["area"]; target: number; title: string; hint: string };

/** A target a little above the average week of the last four, kept between the challenge's floor and cap. */
export function challengeTarget(measure: ChallengeMeasure, history: Activity[]): number {
  const rule = CHALLENGE_RULES[measure];
  const average = history.reduce((n, w) => n + w[measure], 0) / CHALLENGE_LOOKBACK;
  const target = Math.round((average * 1.1) / rule.step) * rule.step;
  return Math.min(rule.cap, Math.max(rule.floor, target));
}

/**
 * Three challenges for a week: homework, studying and the rest of life, each
 * from what the student has been doing in the four weeks before it. Worked
 * out from those weeks only, so they stay the same all week; which ones turn
 * round from week to week. Someone just starting gets ones anyone can do.
 */
export function weeklyChallenges(monday: string, history: Activity[]): Challenge[] {
  const n = weekNumber(monday);
  const used = (m: Measure) => history.some((w) => w[m] > 0);
  const picks: ChallengeMeasure[] = [];
  const pick = (pool: ChallengeMeasure[], fallback: ChallengeMeasure[], turn: number) => {
    const live = pool.filter((m) => used(m) && !picks.includes(m));
    const from = live.length ? live : fallback.filter((m) => !picks.includes(m));
    picks.push(from[((turn % from.length) + from.length) % from.length]);
  };
  if (used("homework_done")) picks.push("homework_on_time");
  pick(STUDY, ["focus_minutes", "study_days"], n);
  // No homework yet: a second study challenge instead.
  if (picks.length < 2) pick(STUDY, ["study_days", "focus_minutes"], n + 1);
  pick(LIFE, ["sleep_nights"], n);
  return picks.map((measure) => {
    const rule = CHALLENGE_RULES[measure];
    const target = challengeTarget(measure, history);
    return { key: `week-${monday}-${measure}`, measure, area: rule.area, target, title: rule.title(target), hint: rule.hint };
  });
}

// ── Badges ────────────────────────────────────────────────────────────────

/** Everything done so far, as it stood at the end of a day, for the badges. */
export type Totals = Activity & {
  xp: number;
  /** Longest runs of days in a row so far. */
  studyRun: number;
  habitRun: number;
  sleepRun: number;
  /** Weekly challenges finished, and the most finished in one week. */
  challenges: number;
  bestWeek: number;
};

export type Badge = { key: string; area: "school" | "study" | "life" | "xp"; title: string; description: string; target: number; value: (t: Totals) => number };

export const BADGES: Badge[] = [
  { key: "first-done", area: "school", title: "Off the list", description: "Finish your first assignment", target: 1, value: (t) => t.homework_done },
  { key: "on-time-25", area: "school", title: "Never late", description: "Finish 25 assignments on time", target: 25, value: (t) => t.homework_on_time },
  { key: "done-100", area: "school", title: "Hundred club", description: "Finish 100 assignments", target: 100, value: (t) => t.homework_done },
  { key: "first-deck", area: "study", title: "Deck builder", description: "Make a flashcard deck", target: 1, value: (t) => t.decks },
  { key: "cards-100", area: "study", title: "Card shark", description: "Answer 100 flashcards", target: 100, value: (t) => t.cards_answered },
  { key: "cards-1000", area: "study", title: "Memory palace", description: "Answer 1,000 flashcards", target: 1000, value: (t) => t.cards_answered },
  { key: "quiz-100", area: "study", title: "Quiz whiz", description: "Answer 100 quiz questions", target: 100, value: (t) => t.quiz_answers },
  { key: "focus-600", area: "study", title: "Deep work", description: "Focus for 10 hours in all", target: 600, value: (t) => t.focus_minutes },
  { key: "study-7", area: "study", title: "Week streak", description: "Study 7 days in a row", target: 7, value: (t) => t.studyRun },
  { key: "study-30", area: "study", title: "Month streak", description: "Study 30 days in a row", target: 30, value: (t) => t.studyRun },
  { key: "habit-30", area: "life", title: "Creature of habit", description: "Tick off a habit 30 days in a row", target: 30, value: (t) => t.habitRun },
  { key: "first-workout", area: "life", title: "First rep", description: "Finish a workout", target: 1, value: (t) => t.workouts },
  { key: "workouts-25", area: "life", title: "Regular", description: "Finish 25 workouts", target: 25, value: (t) => t.workouts },
  { key: "first-record", area: "life", title: "New best", description: "Set a personal record", target: 1, value: (t) => t.records },
  { key: "sleep-7", area: "life", title: "Lights out", description: "Log sleep 7 nights in a row", target: 7, value: (t) => t.sleepRun },
  { key: "goal-1", area: "life", title: "Goal getter", description: "Reach a long-term goal", target: 1, value: (t) => t.goals_reached },
  { key: "challenge-1", area: "xp", title: "Challenge accepted", description: "Finish a weekly challenge", target: 1, value: (t) => t.challenges },
  { key: "sweep", area: "xp", title: "Clean sweep", description: "Finish all three challenges in a week", target: 3, value: (t) => t.bestWeek },
  // Counted in XP, so the way there reads true: 350 of 1,000 XP, not level 3 of 5.
  { key: "level-5", area: "xp", title: "Level 5", description: "Reach level 5, at 1,000 XP", target: levelThreshold(5), value: (t) => t.xp },
  { key: "level-10", area: "xp", title: "Level 10", description: "Reach level 10, at 4,500 XP", target: levelThreshold(10), value: (t) => t.xp },
];

// ── The whole picture ─────────────────────────────────────────────────────

export type BadgeState = { badge: Badge; value: number; earnedOn: string | null };
export type ChallengeState = { challenge: Challenge; value: number; doneOn: string | null };
/** A badge earned or a challenge finished, and the day it happened. */
export type Earned = { key: string; kind: "badge" | "challenge"; title: string; on: string };
export type WeekXp = { monday: string; points: number; challenges: number };

export type XpReport = {
  today: string;
  monday: string;
  totalXp: number;
  level: Level;
  todayXp: number;
  weekXp: number;
  /** This week's XP by where it came from, largest first. */
  weekSources: { source: XpSource; points: number }[];
  /** XP each week, the last eight, this week last. */
  weeks: WeekXp[];
  /** Days in a row earning XP for something done (badges alone do not count), ending today or yesterday. */
  streak: number;
  bestStreak: number;
  badges: BadgeState[];
  challenges: ChallengeState[];
  /** Every badge and challenge, newest first. */
  earned: Earned[];
};

export const WEEKS_SHOWN = 8;

function bump(run: { last: string; length: number }, day: string): number {
  run.length = run.last === shiftDay(day, -1) ? run.length + 1 : 1;
  run.last = day;
  return run.length;
}

const sum = (points: Record<XpSource, number>) => SOURCES.reduce((n, s) => n + points[s], 0);

export const utcDay = (iso: string) => iso.slice(0, 10);

/**
 * XP, level, streaks, badges and challenges from everything done, as of now.
 * Days are walked in order, so each badge and challenge is dated the day it
 * was reached, and its 50 XP counts that day (which can lift the level, and
 * so earn a level badge, the same day).
 */
export function workOutXp(inputs: XpInputs, now: Date, dayOf: (iso: string) => string): XpReport {
  const today = dayOf(now.toISOString());
  const thisMonday = weekStart(today);
  const logs = dayLogs(inputs, now, today, dayOf);
  const days = [...logs.keys()].sort();

  const weekSums = new Map<string, Activity>();
  for (const day of days) {
    const monday = weekStart(day);
    const week = weekSums.get(monday) ?? noActivity();
    addInto(week, (logs.get(day) as DayLog).activity);
    weekSums.set(monday, week);
  }
  const lookback = (monday: string) => Array.from({ length: CHALLENGE_LOOKBACK }, (_, i) => weekSums.get(shiftDay(monday, -7 * (CHALLENGE_LOOKBACK - i))) ?? noActivity());
  const challengeCache = new Map<string, Challenge[]>();
  const challengesFor = (monday: string) => {
    let list = challengeCache.get(monday);
    if (!list) {
      list = weeklyChallenges(monday, lookback(monday));
      challengeCache.set(monday, list);
    }
    return list;
  };

  const totals: Totals = { ...noActivity(), xp: 0, studyRun: 0, habitRun: 0, sleepRun: 0, challenges: 0, bestWeek: 0 };
  const runs = { study: { last: "", length: 0 }, habit: { last: "", length: 0 }, sleep: { last: "", length: 0 } };
  const earned: Earned[] = [];
  const badgeDays = new Map<string, string>();
  const challengeDays = new Map<string, string>();
  const weekXp = new Map<string, number>();
  const weekDone = new Map<string, number>();
  const active = new Set<string>();
  let week = "";
  let soFar = noActivity();

  for (const day of days) {
    const log = logs.get(day) as DayLog;
    const monday = weekStart(day);
    if (monday !== week) {
      week = monday;
      soFar = noActivity();
    }
    addInto(totals, log.activity);
    addInto(soFar, log.activity);
    if (log.activity.study_days) totals.studyRun = Math.max(totals.studyRun, bump(runs.study, day));
    if (log.activity.habit_ticks) totals.habitRun = Math.max(totals.habitRun, bump(runs.habit, day));
    if (log.activity.sleep_nights) totals.sleepRun = Math.max(totals.sleepRun, bump(runs.sleep, day));
    const gained = sum(log.points);
    if (gained > 0) active.add(day);
    totals.xp += gained;

    for (const c of challengesFor(monday)) {
      if (challengeDays.has(c.key) || soFar[c.measure] < c.target) continue;
      challengeDays.set(c.key, day);
      earned.push({ key: c.key, kind: "challenge", title: c.title, on: day });
      log.points.badges += POINTS.badge;
      totals.xp += POINTS.badge;
      totals.challenges += 1;
      weekDone.set(monday, (weekDone.get(monday) ?? 0) + 1);
      totals.bestWeek = Math.max(totals.bestWeek, weekDone.get(monday) ?? 0);
    }
    // A badge's XP can lift the level into a level badge, so look again until nothing is new.
    for (;;) {
      const fresh = BADGES.filter((b) => !badgeDays.has(b.key) && b.value(totals) >= b.target);
      if (fresh.length === 0) break;
      for (const b of fresh) {
        badgeDays.set(b.key, day);
        earned.push({ key: b.key, kind: "badge", title: b.title, on: day });
        log.points.badges += POINTS.badge;
        totals.xp += POINTS.badge;
      }
    }
    weekXp.set(monday, (weekXp.get(monday) ?? 0) + sum(log.points));
  }

  const thisWeek = weekSums.get(thisMonday) ?? noActivity();
  const weekPoints = emptyPoints();
  for (const day of days) {
    if (day < thisMonday) continue;
    const points = (logs.get(day) as DayLog).points;
    for (const s of SOURCES) weekPoints[s] += points[s];
  }

  return {
    today,
    monday: thisMonday,
    totalXp: totals.xp,
    level: levelFor(totals.xp),
    todayXp: logs.has(today) ? sum((logs.get(today) as DayLog).points) : 0,
    weekXp: weekXp.get(thisMonday) ?? 0,
    weekSources: SOURCES.filter((s) => weekPoints[s] > 0)
      .map((source) => ({ source, points: weekPoints[source] }))
      .sort((a, b) => b.points - a.points),
    weeks: Array.from({ length: WEEKS_SHOWN }, (_, i) => {
      const monday = shiftDay(thisMonday, -7 * (WEEKS_SHOWN - 1 - i));
      return { monday, points: weekXp.get(monday) ?? 0, challenges: weekDone.get(monday) ?? 0 };
    }),
    streak: streakOf(active, today),
    bestStreak: longestStreak(active),
    badges: BADGES.map((badge) => ({ badge, value: badge.value(totals), earnedOn: badgeDays.get(badge.key) ?? null })),
    challenges: challengesFor(thisMonday).map((challenge) => ({ challenge, value: thisWeek[challenge.measure], doneOn: challengeDays.get(challenge.key) ?? null })),
    earned: earned.reverse(),
  };
}

/** How far a challenge has got: "3 / 5", or "45 / 60 min" for focus. */
export function progressText(c: ChallengeState): string {
  const n = (v: number) => Math.round(v).toLocaleString("en-US");
  return `${n(Math.min(c.value, c.challenge.target))} / ${n(c.challenge.target)}${c.challenge.measure === "focus_minutes" ? " min" : ""}`;
}

/** The badges not yet earned that are closest to done, closest first. */
export function nearestBadges(report: XpReport, count: number): BadgeState[] {
  return report.badges
    .filter((b) => !b.earnedOn)
    .sort((a, b) => b.value / b.badge.target - a.value / a.badge.target)
    .slice(0, count);
}

/** Campus XP in a few lines, for the assistant: no dates, no history, nothing it could not see on the page. */
export function xpSummary(report: XpReport) {
  return {
    level: report.level.level,
    total_xp: report.totalXp,
    xp_to_next_level: report.level.needed - report.level.into,
    this_week_xp: report.weekXp,
    streak_days: report.streak,
    challenges: report.challenges.map((c) => ({ title: c.challenge.title, progress: progressText(c), done: Boolean(c.doneOn) })),
    badges_earned: report.badges.filter((b) => b.earnedOn).map((b) => b.badge.title),
    next_badges: nearestBadges(report, 3).map((b) => ({ title: b.badge.title, how: b.badge.description, progress: `${Math.min(b.value, b.badge.target).toLocaleString("en-US")} of ${b.badge.target.toLocaleString("en-US")}` })),
  };
}

/** "335 of 1,000": how far a badge has got. */
function badgeProgress(b: BadgeState): string {
  return `${Math.min(b.value, b.badge.target).toLocaleString("en-US")} of ${b.badge.target.toLocaleString("en-US")}`;
}

/** The rest of Campus XP, for the assistant: today, the weeks, where the XP came from, every badge, and what was earned when. */
export function xpDetail(report: XpReport) {
  return {
    today_xp: report.todayXp,
    best_streak: report.bestStreak,
    week_sources: report.weekSources.map((s) => ({ source: SOURCE_LABEL[s.source], points: s.points })),
    weeks: report.weeks.map((w) => ({ monday: w.monday, points: w.points, challenges: w.challenges })),
    badges: report.badges.map((b) => ({ title: b.badge.title, how: b.badge.description, progress: badgeProgress(b), earned_on: b.earnedOn })),
    earned: report.earned.slice(0, 300).map((e) => ({ title: e.title.slice(0, 80), kind: e.kind, on: e.on })),
  };
}

// ── News ──────────────────────────────────────────────────────────────────

/** What this device has already told the student about. */
export type Seen = { keys: string[]; level: number };

/** Something to announce. A badge or challenge carries its key, and a new level its number, so it can be dropped if taken back first. */
export type News = { kind: "badge" | "challenge" | "level" | "summary"; title: string; detail: string; key?: string; level?: number };

/** False once what a piece of news says is no longer so, like a badge whose work was taken back before it was shown. */
export function stillTrue(news: News, report: XpReport): boolean {
  if (news.key) return report.earned.some((e) => e.key === news.key);
  if (news.level) return report.level.level >= news.level;
  return true;
}

/**
 * What to announce since last time, and what has then been seen. The first
 * time on a device, whatever was already earned comes as one summary rather
 * than a pile. Something earned again after an undo is not announced twice.
 */
export function whatsNew(seen: Seen | null, report: XpReport): { news: News[]; seen: Seen } {
  const keys = report.earned.map((e) => e.key);
  const level = report.level.level;
  const next: Seen = { keys: seen ? [...new Set([...seen.keys, ...keys])] : keys, level: Math.max(seen?.level ?? 1, level) };
  if (!seen) {
    const badges = report.badges.filter((b) => b.earnedOn).length;
    const news: News[] = badges ? [{ kind: "summary", title: `${plural(badges, "badge")} so far`, detail: `And level ${level}, from your work up to now.` }] : [];
    return { news, seen: next };
  }
  const known = new Set(seen.keys);
  const fresh = report.earned.filter((e) => !known.has(e.key)).reverse();
  const news: News[] = [];
  if (fresh.length > 3) {
    news.push({ kind: "summary", title: `${fresh.length} badges and challenges`, detail: `+${(fresh.length * POINTS.badge).toLocaleString("en-US")} XP, all in Campus XP.` });
  } else {
    for (const e of fresh) news.push({ kind: e.kind, title: e.kind === "badge" ? `Badge: ${e.title}` : `Challenge done: ${e.title}`, detail: `+${POINTS.badge} XP`, key: e.key });
  }
  if (level > seen.level) news.push({ kind: "level", title: `Level ${level}`, detail: `${(report.level.needed - report.level.into).toLocaleString("en-US")} XP to level ${level + 1}`, level });
  return { news, seen: next };
}
