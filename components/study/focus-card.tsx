"use client";

import { useState } from "react";
import { Coffee, Plus, Square, Timer } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/common/card";
import { ChoiceChips, inputClass } from "@/components/common/field";
import { primaryButton, quietButton } from "@/components/common/sheet";
import { useAssignments } from "@/lib/data/assignments";
import { useDecks, useFocusSessions, useStartFocus, useUpdateFocus } from "@/lib/data/study";
import type { FocusSession } from "@/lib/data/types";
import { isOpen } from "@/lib/domain/attention";
import {
  BREAK_MINUTES,
  BREAK_OFFER_MINUTES,
  DEFAULT_FOCUS_MINUTES,
  EXTEND_MINUTES,
  FOCUS_CHOICES,
  breakOnOffer,
  endedLine,
  endsAt,
  focusTotals,
  focusedMinutes,
  formatCountdown,
  formatMinutes,
  isRunning,
  latestSession,
  remainingMs,
} from "@/lib/domain/focus";
import { askToNotify } from "@/lib/study/focus-alerts";
import { useNow } from "@/lib/use-now";
import { useSeconds } from "@/lib/use-seconds";
import { cn } from "@/lib/utils";

type For = { label: string | null; assignment_id: string | null; deck_id: string | null };

/**
 * The focus timer on the Study page: pick a length and, if you like, what it
 * is for; watch it count down; add five minutes or stop; take a break when it
 * is up. The minute clock is enough when nothing is running.
 */
export function FocusCard() {
  const now = useNow();
  const sessions = useFocusSessions();
  if (!now || sessions.isPending) return null;
  const list = sessions.data ?? [];
  const latest = latestSession(list);
  // Running, or ended in the last few minutes with a break on offer: the second clock takes over.
  const recent = latest && !latest.stopped_at && endsAt(latest).getTime() > now.getTime() - (BREAK_OFFER_MINUTES + 1) * 60_000 ? latest : null;
  return recent ? <Live session={recent} sessions={list} /> : <Idle sessions={list} now={now} offer={null} />;
}

function Live({ session, sessions }: { session: FocusSession; sessions: FocusSession[] }) {
  const now = useSeconds();
  if (!now) return null;
  if (isRunning(session, now)) return <Running session={session} sessions={sessions} now={now} />;
  return <Idle sessions={sessions} now={now} offer={breakOnOffer(session, now) ? session : null} />;
}

function Totals({ sessions, now }: { sessions: FocusSession[]; now: Date }) {
  const { today, week } = focusTotals(sessions, now);
  return (
    <span className="ml-auto text-[11.5px] text-ink-3 tabular" data-focus-totals>
      Today {formatMinutes(today)} · 7 days {formatMinutes(week)}
    </span>
  );
}

function Running({ session, sessions, now }: { session: FocusSession; sessions: FocusSession[]; now: Date }) {
  const update = useUpdateFocus();
  const left = remainingMs(session, now);
  const done = 1 - left / (session.minutes * 60_000);
  const isBreak = session.kind === "break";

  function stop() {
    const at = new Date();
    update.mutate({ id: session.id, patch: { stopped_at: at.toISOString() } });
    if (!isBreak) {
      const minutes = focusedMinutes({ ...session, stopped_at: at.toISOString() }, at);
      toast("Focus stopped", { description: minutes ? `${formatMinutes(minutes)} counted.` : "Less than a minute, so nothing counted." });
    }
  }

  return (
    <Card title="Focus timer" className="mt-[18px]" aside={<Totals sessions={sessions} now={now} />}>
      <div className="px-3.5 pt-3 pb-3.5" data-focus-running={session.kind}>
        <p className="label-caps truncate text-[10px] text-gold">
          {isBreak ? "Break" : "Focus"}
          {session.label ? ` · ${session.label}` : ""}
        </p>
        <p className="mt-1 font-display text-[46px] leading-none font-medium text-gold tabular" data-countdown aria-live="off">
          {formatCountdown(left)}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line-strong" role="presentation">
          <div className={cn("h-full rounded-full transition-[width]", isBreak ? "bg-ink-3" : "bg-gold")} style={{ width: `${Math.min(100, Math.max(0, done * 100))}%` }} />
        </div>
        <div className="mt-3.5 flex flex-wrap gap-2">
          {!isBreak && (
            <button type="button" onClick={() => update.mutate({ id: session.id, patch: { minutes: session.minutes + EXTEND_MINUTES } })} className={quietButton}>
              <Plus className="size-4" strokeWidth={1.9} />
              {EXTEND_MINUTES} min
            </button>
          )}
          <button type="button" onClick={stop} className={quietButton}>
            <Square className="size-3.5 fill-current" strokeWidth={1.9} />
            {isBreak ? "End break" : "Stop"}
          </button>
        </div>
      </div>
    </Card>
  );
}

function Idle({ sessions, now, offer }: { sessions: FocusSession[]; now: Date; offer: FocusSession | null }) {
  const start = useStartFocus();
  const assignments = useAssignments();
  const decks = useDecks();
  const [minutes, setMinutes] = useState<number>(DEFAULT_FOCUS_MINUTES);
  const [forWhat, setForWhat] = useState("");

  const open = (assignments.data ?? [])
    .filter(isOpen)
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
    .slice(0, 20);
  const deckList = decks.data ?? [];

  function chosen(): For {
    const [kind, id] = forWhat.split(":");
    if (kind === "a") return { label: open.find((a) => a.id === id)?.title ?? null, assignment_id: id, deck_id: null };
    if (kind === "d") return { label: deckList.find((d) => d.id === id)?.title ?? null, assignment_id: null, deck_id: id };
    return { label: null, assignment_id: null, deck_id: null };
  }

  function begin(kind: "focus" | "break", length: number, what: For) {
    askToNotify();
    start.mutate({ id: crypto.randomUUID(), kind, minutes: length, ...what, at: new Date() });
  }

  return (
    <Card title="Focus timer" className="mt-[18px]" aside={<Totals sessions={sessions} now={now} />}>
      <div className="px-3.5 pt-3 pb-3.5" data-focus-idle>
        {offer && (
          <div className="mb-3.5 flex flex-wrap items-center gap-3 rounded-md border border-gold-line bg-gold/[0.045] px-3 py-2.5" data-break-offer>
            <Coffee className="size-[18px] shrink-0 text-gold" strokeWidth={1.8} />
            <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink pointer-coarse:text-[14px]">{endedLine(offer)} Time for a short break.</p>
            <button type="button" onClick={() => begin("break", BREAK_MINUTES, { label: null, assignment_id: null, deck_id: null })} className={primaryButton}>
              Start {BREAK_MINUTES}-minute break
            </button>
          </div>
        )}
        <p className="text-[13px] leading-snug text-ink-2 pointer-coarse:text-[14px]">Work on one thing for a set time, then take a {BREAK_MINUTES}-minute break.</p>
        <div className="mt-3">
          <ChoiceChips
            label="How long"
            value={minutes}
            options={FOCUS_CHOICES.map((m) => ({ value: m, label: `${m} min` }))}
            onChange={(value) => value && setMinutes(value)}
          />
        </div>
        <label className="mt-3 block">
          <span className="sr-only">What it is for</span>
          <select aria-label="What it is for" value={forWhat} onChange={(e) => setForWhat(e.target.value)} className={cn(inputClass, "pr-8")}>
            <option value="">Nothing in particular</option>
            {open.length > 0 && (
              <optgroup label="Homework">
                {open.map((a) => (
                  <option key={a.id} value={`a:${a.id}`}>
                    {a.title}
                  </option>
                ))}
              </optgroup>
            )}
            {deckList.length > 0 && (
              <optgroup label="Flashcards">
                {deckList.map((d) => (
                  <option key={d.id} value={`d:${d.id}`}>
                    {d.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <button type="button" onClick={() => begin("focus", minutes, chosen())} className={cn(primaryButton, "mt-3")}>
          <Timer className="size-4" strokeWidth={1.9} />
          Start focus
        </button>
      </div>
    </Card>
  );
}
