"use client";

import { useState } from "react";
import { ChoiceChips, FieldLabel, FormError, inputClass } from "@/components/common/field";
import { SheetHeader, primaryButton, quietButton, sheetClass } from "@/components/common/sheet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLogSleep, useRemoveSleep, useSleepLogs } from "@/lib/data/sleep";
import type { SleepLog } from "@/lib/data/types";
import { formatShortDate } from "@/lib/dates";
import { fromISODate, toISODate } from "@/lib/domain/local-date";
import { QUALITY_LABEL, formatSleep, minutesAsleep, nightBefore, sleepProblem } from "@/lib/domain/sleep";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** Logs a night's sleep, or changes or removes one. */
export function SleepDialog() {
  const panel = useUI((s) => s.sleep);
  const close = useUI((s) => s.closeSleep);
  return (
    <Dialog open={panel.open} onOpenChange={(open) => !open && close()}>
      <DialogContent showCloseButton={false} className={cn(sheetClass(), "flex flex-col")}>
        <DialogTitle className="sr-only">Log sleep</DialogTitle>
        <DialogDescription className="sr-only">When you went to bed and when you woke up, for one night.</DialogDescription>
        {panel.nonce > 0 && <Body key={panel.nonce} night={panel.id} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ night, onClose }: { night: string | null; onClose: () => void }) {
  const now = useNow();
  const logs = useSleepLogs();
  if (!now || logs.isPending) {
    return (
      <>
        <SheetHeader title="Log sleep" onClose={onClose} />
        <p className="px-4 py-6 text-[14px] text-ink-3">Loading…</p>
      </>
    );
  }
  const today = toISODate(now);
  return <Form logs={logs.data ?? []} today={today} first={night ?? nightBefore(today)} onClose={onClose} />;
}

const QUALITIES = [1, 2, 3, 4, 5].map((q) => ({ value: q, label: QUALITY_LABEL[q] }));

function Form({ logs, today, first, onClose }: { logs: SleepLog[]; today: string; first: string; onClose: () => void }) {
  const log = useLogSleep();
  const remove = useRemoveSleep();
  const byNight = new Map(logs.map((l) => [l.night, l]));
  // A new night starts from the times last logged, which are usually close.
  const latest = logs.at(-1);
  const start = byNight.get(first);
  const [night, setNight] = useState(first);
  const [bed, setBed] = useState(start?.bed_at ?? latest?.bed_at ?? "22:30");
  const [wake, setWake] = useState(start?.wake_at ?? latest?.wake_at ?? "06:30");
  const [quality, setQuality] = useState<number | null>(start?.quality ?? null);
  const [error, setError] = useState<string | null>(null);
  const existing = byNight.get(night) ?? null;
  const minutes = minutesAsleep(bed, wake);
  const problem = sleepProblem(minutes);
  const lastNight = nightBefore(today);

  function pickNight(next: string) {
    setNight(next);
    setError(null);
    const found = byNight.get(next);
    if (found) {
      setBed(found.bed_at);
      setWake(found.wake_at);
      setQuality(found.quality);
    }
  }

  function submit() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(night) || night > lastNight) return setError("Pick the night from the calendar: the day it began. Tonight can be logged tomorrow morning.");
    if (problem || minutes === null) return setError(problem);
    log.mutate({ night, bed_at: bed, wake_at: wake, minutes, quality });
    onClose();
  }

  const nightName = /^\d{4}-\d{2}-\d{2}$/.test(night) ? (night === lastNight ? "Last night" : `${formatShortDate(fromISODate(night))}, the night`) : "That night";
  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <SheetHeader title={existing ? "Sleep" : "Log sleep"} onClose={onClose} />
      <div className="scroll-y min-h-0 flex-1 space-y-4 px-4 pt-4 pb-5">
        <div>
          <FieldLabel htmlFor="sleep-night" hint="The day it began">
            Night of
          </FieldLabel>
          <input id="sleep-night" type="date" className={inputClass} value={night} max={lastNight} onChange={(e) => pickNight(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="sleep-bed">Went to bed</FieldLabel>
            <input id="sleep-bed" type="time" className={inputClass} value={bed} onChange={(e) => setBed(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="sleep-wake">Woke up</FieldLabel>
            <input id="sleep-wake" type="time" className={inputClass} value={wake} onChange={(e) => setWake(e.target.value)} />
          </div>
        </div>
        <p className="text-[13.5px] text-ink-2 pointer-coarse:text-[14.5px]" aria-live="polite" data-sleep-total>
          {minutes !== null && !problem ? (
            <>
              {nightName}: <b className="font-medium text-ink tabular">{formatSleep(minutes)}</b> of sleep.
            </>
          ) : (
            <span className="text-ink-3">{problem}</span>
          )}
        </p>
        <div>
          <FieldLabel hint="Optional">How was it?</FieldLabel>
          <ChoiceChips label="How was it?" options={QUALITIES} value={quality} onChange={setQuality} allowNone />
        </div>
        <FormError>{error}</FormError>
      </div>
      <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
        {existing && (
          <button
            type="button"
            className={quietButton}
            onClick={() => {
              remove(existing);
              onClose();
            }}
          >
            Remove
          </button>
        )}
        <button type="submit" className={cn(primaryButton, "ml-auto")}>
          {existing ? "Save" : "Log sleep"}
        </button>
      </footer>
    </form>
  );
}
