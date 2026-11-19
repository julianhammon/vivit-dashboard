"use client";

import { useXpInputs } from "@/lib/data/xp";
import { toISODate } from "@/lib/domain/local-date";
import { workOutXp, type XpInputs, type XpReport } from "@/lib/domain/xp";

// Campus XP as of now: the level, this week, the challenges and the badges.
// Several parts of the screen show it at once, so it is worked out once for
// each change to the data (or each minute, for a focus session still going)
// and the same report is handed to all of them.

const localDay = (iso: string) => toISODate(new Date(iso));

let last: { inputs: XpInputs; minute: number; report: XpReport } | null = null;

function sameInputs(a: XpInputs, b: XpInputs): boolean {
  return (Object.keys(a) as (keyof XpInputs)[]).every((key) => a[key] === b[key]);
}

/** The report for this data at this minute: the one already worked out, if nothing has changed. */
function reportFor(inputs: XpInputs, now: Date): XpReport {
  if (!last || last.minute !== now.getTime() || !sameInputs(last.inputs, inputs)) {
    last = { inputs, minute: now.getTime(), report: workOutXp(inputs, now, localDay) };
  }
  return last.report;
}

/** The XP report, or null until the data has been read. */
export function useXp(now: Date | null): XpReport | null {
  const inputs = useXpInputs();
  return inputs && now ? reportFor(inputs, now) : null;
}
