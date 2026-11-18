import { describe, expect, it } from "vitest";
import type { MemoryState, StudyCard } from "@/lib/data/types";
import { intervalLabel, isDue, mastery, preview, rate, recall, reviewQueue, scheduler, validMemory } from "@/lib/domain/srs";

const fixed = scheduler(false);
const now = new Date("2026-11-12T15:00:00Z");
const fresh: MemoryState = { due: now.toISOString(), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0, last_review: null };

const days = (m: MemoryState, from: Date) => (Date.parse(m.due) - from.getTime()) / 86_400_000;

describe("answering a card", () => {
  it("brings a new card back sooner the worse it went", () => {
    const again = rate(fresh, 1, now, fixed);
    const good = rate(fresh, 3, now, fixed);
    const easy = rate(fresh, 4, now, fixed);
    expect(Date.parse(again.due)).toBeLessThan(Date.parse(good.due));
    expect(Date.parse(good.due)).toBeLessThanOrEqual(Date.parse(easy.due));
    expect(easy.reps).toBe(1);
    expect(easy.last_review).toBe(now.toISOString());
  });

  it("spaces a well-known card further out each time", () => {
    let m = rate(fresh, 4, now, fixed);
    let at = new Date(m.due);
    const gaps: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const next = rate(m, 3, at, fixed);
      gaps.push(days(next, at));
      m = next;
      at = new Date(m.due);
    }
    expect(gaps[1]).toBeGreaterThan(gaps[0]);
    expect(gaps[2]).toBeGreaterThan(gaps[1]);
  });

  it("labels each answer with when the card comes back", () => {
    const labels = preview(fresh, now, fixed);
    expect(Object.keys(labels)).toEqual(["1", "2", "3", "4"]);
    expect(labels[1]).toMatch(/^\d+m$/);
  });
});

describe("intervals in words", () => {
  it("picks a sensible unit", () => {
    expect(intervalLabel(30_000)).toBe("1m");
    expect(intervalLabel(10 * 60_000)).toBe("10m");
    expect(intervalLabel(3 * 3600_000)).toBe("3h");
    expect(intervalLabel(2 * 86_400_000)).toBe("2d");
    expect(intervalLabel(21 * 86_400_000)).toBe("3w");
    expect(intervalLabel(120 * 86_400_000)).toBe("4mo");
    expect(intervalLabel(365 * 86_400_000)).toBe("1y");
  });
});

describe("recall and mastery", () => {
  it("counts a new card as not known, and a just-reviewed one as well known", () => {
    expect(recall(fresh, now)).toBe(0);
    const learned = rate(rate(fresh, 4, now, fixed), 4, new Date(now.getTime() + 86_400_000), fixed);
    expect(recall(learned, new Date(learned.last_review as string))).toBeGreaterThan(0.95);
  });

  it("fades as time passes", () => {
    const learned = rate(fresh, 3, now, fixed);
    const soon = recall(learned, new Date(now.getTime() + 3600_000));
    const later = recall(learned, new Date(now.getTime() + 30 * 86_400_000));
    expect(later).toBeLessThan(soon);
  });

  it("averages over a deck, with nothing to average as null", () => {
    expect(mastery([], now)).toBeNull();
    expect(mastery([fresh, fresh], now)).toBe(0);
    const learned = rate(fresh, 4, now, fixed);
    const half = mastery([fresh, learned], now) as number;
    expect(half).toBeGreaterThan(0.4);
    expect(half).toBeLessThanOrEqual(0.5);
  });
});

describe("what is due, and in what order", () => {
  const card = (id: string, m: Partial<MemoryState>, created = "2026-11-01T00:00:00Z"): StudyCard => ({
    ...fresh,
    ...m,
    id,
    deck_id: "d",
    front: id,
    back: id,
    distractors: [],
    position: 0,
    source: "local",
    external_id: null,
    read_only: false,
    created_at: created,
    updated_at: created,
    deleted_at: null,
  });

  it("puts learning cards first, then reviews by how overdue, then new cards as made", () => {
    const queue = reviewQueue(
      [
        card("new-2", { due: "2026-11-02T00:00:00Z" }, "2026-11-02T00:00:00Z"),
        card("review-late", { state: 2, reps: 3, due: "2026-11-10T00:00:00Z" }),
        card("new-1", { due: "2026-11-01T00:00:00Z" }, "2026-11-01T00:00:00Z"),
        card("learning", { state: 1, reps: 1, due: "2026-11-12T14:00:00Z" }),
        card("review-later", { state: 2, reps: 3, due: "2026-11-11T00:00:00Z" }),
        card("not-yet", { state: 2, reps: 3, due: "2026-11-20T00:00:00Z" }),
      ],
      now,
    );
    expect(queue.map((c) => c.id)).toEqual(["learning", "review-late", "review-later", "new-1", "new-2"]);
    expect(isDue({ due: "2026-11-20T00:00:00Z", state: 2 }, now)).toBe(false);
  });

  it("always counts a card never studied as due, even one made a moment from now", () => {
    expect(isDue({ due: "2026-11-12T15:00:30Z", state: 0 }, now)).toBe(true);
    expect(isDue({ due: "2026-11-12T15:00:30Z", state: 1 }, now)).toBe(false);
  });
});

describe("a card whose memory is not readable", () => {
  const broken = { due: undefined, state: undefined, created_at: "2026-11-01T00:00:00Z" } as unknown as MemoryState;

  it("counts as new: due, not known, and answerable without an error", () => {
    expect(validMemory(broken)).toMatchObject({ state: 0, reps: 0, due: "2026-11-01T00:00:00Z" });
    expect(isDue(broken, now)).toBe(true);
    expect(recall(broken, now)).toBe(0);
    expect(() => preview(broken, now, fixed)).not.toThrow();
    expect(rate(broken, 3, now, fixed).reps).toBe(1);
  });
});
