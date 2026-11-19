import { describe, expect, it } from "vitest";
import {
  BADGES,
  NO_INPUTS,
  challengeTarget,
  levelFor,
  levelThreshold,
  longestStreak,
  noActivity,
  shiftDay,
  stillTrue,
  streakOf,
  utcDay,
  weekStart,
  weeklyChallenges,
  whatsNew,
  workOutXp,
  type Activity,
  type XpInputs,
} from "@/lib/domain/xp";

// Thursday 19 November 2026, in the evening. Its week began Monday the 16th.
const NOW = new Date("2026-11-19T20:00:00Z");
const at = (day: string, time = "15:00:00") => `${day}T${time}.000Z`;
const times = (n: number, value: string) => Array.from({ length: n }, () => value);
const xp = (more: Partial<XpInputs>, now = NOW) => workOutXp({ ...NO_INPUTS, ...more }, now, utcDay);
const week = (more: Partial<Activity>): Activity => ({ ...noActivity(), ...more });
const badge = (r: ReturnType<typeof xp>, key: string) => r.badges.find((b) => b.badge.key === key);

describe("levels", () => {
  it("need 100 more XP each level than the last", () => {
    expect([1, 2, 3, 4, 5].map(levelThreshold)).toEqual([0, 100, 300, 600, 1000]);
  });

  it("work out the level and the way to the next", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, needed: 100, next: 100 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(450)).toMatchObject({ level: 3, into: 150, needed: 300, fraction: 0.5, next: 600 });
  });
});

describe("points", () => {
  it("homework: 20 for finishing, 10 more by its due day", () => {
    const r = xp({
      homework: [
        { completed_at: at("2026-11-18"), due_date: "2026-11-18" },
        { completed_at: at("2026-11-19"), due_date: "2026-11-18" },
        { completed_at: at("2026-11-19"), due_date: null },
      ],
    });
    expect(r.weekSources).toEqual([
      { source: "homework", points: 80 },
      { source: "badges", points: 50 },
    ]);
    expect(badge(r, "first-done")?.earnedOn).toBe("2026-11-18");
    expect(r.totalXp).toBe(130);
  });

  it("flashcards and quiz questions 2 each, right or wrong; focus 1 a minute, a running session so far", () => {
    const r = xp({
      reviews: [at("2026-11-19"), at("2026-11-19")],
      quizzes: [{ taken_at: at("2026-11-19"), total: 5 }],
      focus: [
        { started_at: "2026-11-19T19:30:00.000Z", minutes: 50, stopped_at: null },
        { started_at: at("2026-11-17"), minutes: 25, stopped_at: "2026-11-17T15:10:00.000Z" },
      ],
    });
    expect(r.weekSources).toEqual([
      { source: "focus", points: 40 },
      { source: "study", points: 14 },
    ]);
    expect(r.todayXp).toBe(44);
  });

  it("habits 10 a tick, workouts 40, a night's sleep 5, goal steps 25, a goal reached 200", () => {
    const r = xp({
      habitTicks: ["2026-11-17", "2026-11-18"],
      workouts: [{ started_at: at("2026-11-18"), records: 0 }],
      sleep: ["2026-11-17"],
      goalSteps: [at("2026-11-18")],
      goalsReached: [at("2026-11-19")],
    });
    expect(r.weekSources).toEqual([
      { source: "goals", points: 225 },
      { source: "badges", points: 100 },
      { source: "workouts", points: 40 },
      { source: "habits", points: 20 },
      { source: "sleep", points: 5 },
    ]);
    expect(r.totalXp).toBe(390);
    expect(r.level).toMatchObject({ level: 3, into: 90, needed: 300 });
  });

  it("counts nothing before it happens", () => {
    expect(xp({ reviews: [at("2026-11-20")], habitTicks: ["2026-11-20"] }).totalXp).toBe(0);
  });

  it("goes when the work is taken back", () => {
    const done = { completed_at: at("2026-11-18"), due_date: null };
    expect(xp({ homework: [done] }).totalXp).toBe(80);
    expect(xp({ homework: [] }).totalXp).toBe(0);
  });
});

describe("weeks run Monday to Sunday", () => {
  it("finds the week's Monday", () => {
    expect(weekStart("2026-11-19")).toBe("2026-11-16");
    expect(weekStart("2026-11-16")).toBe("2026-11-16");
    expect(weekStart("2026-11-22")).toBe("2026-11-16");
    expect(weekStart("2026-11-01")).toBe("2026-10-26");
    expect(shiftDay("2026-11-30", 1)).toBe("2026-12-01");
  });

  it("totals the last eight weeks, this week last", () => {
    const r = xp({ habitTicks: ["2026-11-10", "2026-11-18", "2026-11-19"] });
    expect(r.weeks).toHaveLength(8);
    expect(r.weeks.at(-1)).toEqual({ monday: "2026-11-16", points: 20, challenges: 0 });
    expect(r.weeks.at(-2)).toEqual({ monday: "2026-11-09", points: 10, challenges: 0 });
    expect(r.weeks[0].monday).toBe("2026-09-28");
    expect(r.weekXp).toBe(20);
  });
});

describe("streaks", () => {
  const days = new Set(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-10", "2026-11-11"]);

  it("count the current run, keeping yesterday's while today is open", () => {
    expect(streakOf(days, "2026-11-11")).toBe(2);
    expect(streakOf(days, "2026-11-12")).toBe(2);
    expect(streakOf(days, "2026-11-13")).toBe(0);
  });

  it("find the longest run anywhere", () => {
    expect(longestStreak(days)).toBe(3);
    expect(longestStreak(new Set())).toBe(0);
  });

  it("count days earning XP for something done", () => {
    const r = xp({ habitTicks: ["2026-11-14", "2026-11-17", "2026-11-18"], sleep: ["2026-11-15"] });
    expect(r.streak).toBe(2);
    expect(r.bestStreak).toBe(2);
  });
});

describe("weekly challenges", () => {
  it("give someone just starting three that anyone can do, at their smallest", () => {
    const list = weeklyChallenges("2026-11-16", [week({}), week({}), week({}), week({})]);
    expect(list.map((c) => c.measure).sort()).toEqual(["focus_minutes", "sleep_nights", "study_days"]);
    expect(list.map((c) => c.title).sort()).toEqual(["Focus for 1 hour", "Log sleep on 3 nights", "Study on 3 days"]);
    expect(list[0].key).toMatch(/^week-2026-11-16-/);
  });

  it("pick homework, studying and life from what the student does, about 10% over their usual week", () => {
    const usual = week({ homework_done: 6, homework_on_time: 5, cards_answered: 100, workouts: 3 });
    expect(weeklyChallenges("2026-11-16", [usual, usual, usual, usual]).map((c) => c.title)).toEqual([
      "Finish 6 assignments on time",
      "Answer 100 flashcards",
      "Work out 3 times",
    ]);
  });

  it("turn round from week to week", () => {
    const busy = week({ cards_answered: 200, focus_minutes: 300, study_days: 5, habit_ticks: 20, sleep_nights: 6 });
    const history = [busy, busy, busy, busy];
    const one = weeklyChallenges("2026-11-16", history).map((c) => c.measure);
    const two = weeklyChallenges("2026-11-23", history).map((c) => c.measure);
    expect(one).toHaveLength(3);
    expect(new Set(one).size).toBe(3);
    expect(two).not.toEqual(one);
  });

  it("keep each target between its smallest and largest", () => {
    expect(challengeTarget("cards_answered", times(4, "").map(() => week({ cards_answered: 5000 })))).toBe(1000);
    expect(challengeTarget("workouts", [week({}), week({}), week({}), week({ workouts: 1 })])).toBe(2);
    expect(challengeTarget("focus_minutes", times(4, "").map(() => week({ focus_minutes: 200 })))).toBe(225);
  });

  it("stay the same all week, whatever is done in it", () => {
    const before = { reviews: times(120, at("2026-11-10")) };
    const monday = xp(before, new Date("2026-11-16T08:00:00Z")).challenges.map((c) => c.challenge);
    const thursday = xp({ ...before, reviews: [...before.reviews, ...times(80, at("2026-11-18"))] }).challenges.map((c) => c.challenge);
    expect(thursday).toEqual(monday);
  });

  it("are dated the day they are done, and worth 50 XP", () => {
    const r = xp({ sleep: ["2026-11-16", "2026-11-17", "2026-11-18"] });
    const sleep = r.challenges.find((c) => c.challenge.measure === "sleep_nights");
    expect(sleep).toMatchObject({ value: 3, doneOn: "2026-11-18" });
    expect(sleep?.challenge.key).toBe("week-2026-11-16-sleep_nights");
    // 15 for the nights, 50 for the challenge and 50 for the Challenge accepted badge.
    expect(badge(r, "challenge-1")?.earnedOn).toBe("2026-11-18");
    expect(r.totalXp).toBe(115);
    expect(r.weeks.at(-1)?.challenges).toBe(1);
  });
});

describe("badges", () => {
  it("each has its own key", () => {
    expect(new Set(BADGES.map((b) => b.key)).size).toBe(BADGES.length);
  });

  it("are dated the day they were reached, and go if the work is taken back", () => {
    const reviews = [...times(60, at("2026-11-10")), ...times(50, at("2026-11-12"))];
    const r = xp({ reviews });
    expect(badge(r, "cards-100")).toMatchObject({ value: 110, earnedOn: "2026-11-12" });
    expect(r.totalXp).toBe(270);
    expect(badge(xp({ reviews: reviews.slice(11) }), "cards-100")).toMatchObject({ value: 99, earnedOn: null });
  });

  it("count streaks of days in a row", () => {
    const nights = Array.from({ length: 7 }, (_, i) => shiftDay("2026-11-01", i));
    expect(badge(xp({ sleep: nights }), "sleep-7")?.earnedOn).toBe("2026-11-07");
    expect(badge(xp({ sleep: nights.filter((d) => d !== "2026-11-04") }), "sleep-7")?.earnedOn).toBeNull();
  });

  it("can lift the level into a level badge the same day", () => {
    // 960 XP of habits and a homework (30) make 990; its badge's 50 reaches level 5, and that badge adds 50 more.
    const r = xp({ habitTicks: times(96, "2026-11-18"), homework: [{ completed_at: at("2026-11-18"), due_date: null }] });
    expect(badge(r, "first-done")?.earnedOn).toBe("2026-11-18");
    expect(badge(r, "level-5")?.earnedOn).toBe("2026-11-18");
    expect(r.totalXp).toBe(1090);
    expect(r.earned.map((e) => e.key)).toEqual(["level-5", "first-done"]);
  });
});

describe("news", () => {
  const empty = xp({});
  const cards = xp({ reviews: times(100, at("2026-11-19")) });

  it("the first time on a device, sums up what was already earned", () => {
    expect(whatsNew(null, empty)).toEqual({ news: [], seen: { keys: [], level: 1 } });
    const first = whatsNew(null, cards);
    expect(first.news).toEqual([{ kind: "summary", title: "1 badge so far", detail: "And level 2, from your work up to now." }]);
    expect(first.seen).toEqual({ keys: ["cards-100"], level: 2 });
  });

  it("then announces each new badge and level once", () => {
    const { news, seen } = whatsNew({ keys: [], level: 1 }, cards);
    expect(news).toEqual([
      { kind: "badge", title: "Badge: Card shark", detail: "+50 XP", key: "cards-100" },
      { kind: "level", title: "Level 2", detail: "50 XP to level 3", level: 2 },
    ]);
    // Taken back and done again: already announced.
    expect(whatsNew(seen, empty).news).toEqual([]);
    expect(whatsNew(whatsNew(seen, empty).seen, cards).news).toEqual([]);
  });

  it("is dropped if what it says was taken back before it was shown", () => {
    const [badgeNews, levelNews] = whatsNew({ keys: [], level: 1 }, cards).news;
    expect(stillTrue(badgeNews, cards)).toBe(true);
    expect(stillTrue(levelNews, cards)).toBe(true);
    expect(stillTrue(badgeNews, empty)).toBe(false);
    expect(stillTrue(levelNews, empty)).toBe(false);
  });

  it("puts many at once in one line", () => {
    const lots = xp({
      reviews: times(100, at("2026-11-19")),
      homework: [{ completed_at: at("2026-11-19"), due_date: null }],
      workouts: [{ started_at: at("2026-11-19"), records: 1 }],
      goalsReached: [at("2026-11-19")],
    });
    expect(whatsNew({ keys: [], level: 9 }, lots).news).toEqual([{ kind: "summary", title: "5 badges and challenges", detail: "+250 XP, all in Campus XP." }]);
  });
});
