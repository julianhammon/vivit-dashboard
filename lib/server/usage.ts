import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import { OPEN_CODE } from "@/lib/assistant/open-code";

// Who may use the AI, and how much. The AI is paid for by the project's own
// Anthropic key and the site has no accounts. Every AI request carries an
// access code: since 2026-12-08 every device has one built in (OPEN_CODE), so
// the AI works for anyone who opens the app, and ASSISTANT_OPEN=off goes back
// to codes that were handed out. What limits the cost is counted here: the
// server keeps a few counts in Redis (Upstash, through
// the Vercel Marketplace): requests per device per day, requests per network
// address per day, wrong codes per address per day, and dollars spent this
// month. Nothing a student writes is stored here, only the counts, and network
// addresses only as a hash.
//
// Days and months are UTC.

function positive(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Requests one device may make in a day. */
export const DAILY_PER_DEVICE = positive(process.env.ASSISTANT_DAILY_LIMIT, 40);
/** Requests from one network address in a day: a few devices behind one school network. */
const DAILY_PER_ADDRESS = positive(process.env.ASSISTANT_ADDRESS_LIMIT, 150);
/** Wrong access codes from one address in a day before it is turned away. */
const WRONG_CODES_PER_ADDRESS = 20;
/** The most the AI may spend in a calendar month, in dollars. */
export const MONTHLY_CAP_USD = positive(process.env.ASSISTANT_MONTHLY_CAP_USD, 10);

const DAY_SECONDS = 86_400;
const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ── The counts ─────────────────────────────────────────────────────────────

type Counter = {
  /** Adds one and returns the new count; the key expires after `ttl` seconds. */
  incr(key: string, ttl: number): Promise<number>;
  /** Adds `by` and returns the new total; the key expires after `ttl` seconds. */
  incrBy(key: string, by: number, ttl: number): Promise<number>;
  get(key: string): Promise<number>;
};

function redisCounter(redis: Redis): Counter {
  return {
    async incr(key, ttl) {
      const [count] = await redis.multi().incr(key).expire(key, ttl).exec<[number, number]>();
      return count;
    },
    async incrBy(key, by, ttl) {
      const [total] = await redis.multi().incrby(key, by).expire(key, ttl).exec<[number, number]>();
      return total;
    },
    async get(key) {
      return Number((await redis.get<number>(key)) ?? 0);
    },
  };
}

/** For running the app locally without the Redis settings. Never used in production. */
function memoryCounter(): Counter {
  const counts = new Map<string, number>();
  return {
    async incr(key) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts.get(key)!;
    },
    async incrBy(key, by) {
      counts.set(key, (counts.get(key) ?? 0) + by);
      return counts.get(key)!;
    },
    async get(key) {
      return counts.get(key) ?? 0;
    },
  };
}

let counter: Counter | null | undefined;
function counts(): Counter | null {
  if (counter === undefined) {
    const url = process.env.KV_REST_API_URL;
    const token = process.env.KV_REST_API_TOKEN;
    if (url && token) counter = redisCounter(new Redis({ url, token }));
    else counter = process.env.NODE_ENV === "production" ? null : memoryCounter();
  }
  return counter;
}

const today = () => new Date().toISOString().slice(0, 10);
const thisMonth = () => new Date().toISOString().slice(0, 7);
const monthKey = () => `ai:spend:${thisMonth()}`;

function hash(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

/** A network address as a short hash, so the address itself is never stored. */
function addressOf(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return hash(`vivit:${forwarded || request.headers.get("x-real-ip") || "unknown"}`).toString("hex").slice(0, 20);
}

// ── Access codes ───────────────────────────────────────────────────────────

/** "vivit-k7m4qx " and "VIVIT-K7M4QX" are the same code. */
export function normalizeCode(code: string): string {
  return code.replace(/\s+/g, "").toUpperCase();
}

/** Whether `code` is one of the codes in ASSISTANT_CODES (comma-separated), compared in constant time. */
export function codeMatches(code: string, configured = process.env.ASSISTANT_CODES ?? ""): boolean {
  const given = hash(normalizeCode(code));
  let match = false;
  for (const known of configured.split(",").map(normalizeCode).filter(Boolean)) {
    if (timingSafeEqual(given, hash(known))) match = true;
  }
  return match;
}

/**
 * What to make of a code: "yes" for one that was handed out, or for the
 * built-in one while it is accepted; "closed" for the built-in one once it is
 * switched off (nobody mistyped anything); "no" for anything else.
 */
export function verdict(code: unknown, configured = process.env.ASSISTANT_CODES ?? "", open = process.env.ASSISTANT_OPEN): "yes" | "closed" | "no" {
  if (typeof code !== "string") return "no";
  if (normalizeCode(code) === OPEN_CODE) return (open ?? "").trim().toLowerCase() === "off" ? "closed" : "yes";
  return codeMatches(code, configured) ? "yes" : "no";
}

// ── The gate every AI route goes through ───────────────────────────────────

export type Refusal = { error: string; reason: "setup" | "code" | "device" | "limit" | "budget" };

function refuse(status: number, body: Refusal): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Lets a request through, or says why not. Checks the code, then this month's
 * spending, then the device's and the address's counts for today. A request
 * that gets through counts toward today's limits whether or not it succeeds.
 */
export async function admit(request: Request, input: { code?: unknown; device?: unknown }): Promise<Response | null> {
  const store = counts();
  if (!process.env.ANTHROPIC_API_KEY || !process.env.ASSISTANT_CODES || !store) {
    return refuse(503, { error: "The assistant is not set up on the server yet.", reason: "setup" });
  }

  const address = addressOf(request);
  const allowed = verdict(input.code);
  // The built-in code after it was switched off is not a wrong guess, so it is not counted as one.
  if (allowed === "closed") return refuse(401, { error: "The assistant needs an access code. Enter the one you were given.", reason: "code" });
  if (allowed === "no") {
    const wrong = await store.incr(`ai:wrong:${address}:${today()}`, 2 * DAY_SECONDS);
    if (wrong > WRONG_CODES_PER_ADDRESS) return refuse(429, { error: "Too many wrong codes today. Try again tomorrow.", reason: "limit" });
    return refuse(401, { error: "That access code is not right.", reason: "code" });
  }
  if (typeof input.device !== "string" || !DEVICE_ID.test(input.device)) {
    return refuse(400, { error: "This device could not be recognised. Reload the page and try again.", reason: "device" });
  }

  const spent = (await store.get(monthKey())) / 1_000_000;
  if (spent >= MONTHLY_CAP_USD) {
    return refuse(429, { error: "The assistant has used this month's budget. It will be back on the 1st.", reason: "budget" });
  }
  const mine = await store.incr(`ai:device:${input.device}:${today()}`, 2 * DAY_SECONDS);
  if (mine > DAILY_PER_DEVICE) {
    return refuse(429, { error: `That is the ${DAILY_PER_DEVICE} requests this device gets today. Try again tomorrow.`, reason: "limit" });
  }
  const shared = await store.incr(`ai:address:${address}:${today()}`, 2 * DAY_SECONDS);
  if (shared > DAILY_PER_ADDRESS) {
    return refuse(429, { error: "This network has used today's requests. Try again tomorrow.", reason: "limit" });
  }
  return null;
}

/** Adds what a request cost to this month's total. Never throws: a failed count must not fail the answer. */
export async function charge(usd: number): Promise<void> {
  const store = counts();
  if (!store || !(usd > 0)) return;
  try {
    await store.incrBy(monthKey(), Math.ceil(usd * 1_000_000), 45 * DAY_SECONDS);
  } catch (error) {
    console.error("could not record AI spending:", error instanceof Error ? error.name : "unknown");
  }
}
