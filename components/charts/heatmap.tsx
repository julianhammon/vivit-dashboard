"use client";

import { useRef } from "react";
import { SrTable, Tip, useActive, useWidth } from "@/components/charts/chart-kit";

export type HeatLevel = 0 | 1 | 2 | 3 | null;

export type HeatCell = {
  date: string;
  /** 0 to 3 from nothing done to all of it; null when nothing was due. */
  level: HeatLevel;
  tip: string;
} | null;

const LABEL_W = 16;
const TOP = 16;
const GAP = 2;
const ROW_LETTERS = ["M", "", "W", "", "F", "", ""];

/** The fill for each level: one hue, brighter for more done. Not due is an empty outline. */
export function levelClass(level: HeatLevel): string {
  if (level === null) return "fill-transparent stroke-line-strong";
  return ["fill-line-strong", "fill-gold/30", "fill-gold/60", "fill-gold"][level];
}

const monthName = new Intl.DateTimeFormat("en-US", { month: "short" });

/**
 * Days as small squares, a column for each week (Monday at the top), months
 * along the top. Each square has a tooltip, by pointer or tap, and the arrow
 * keys move through the days.
 */
export function Heatmap({
  columns,
  today,
  label,
  rows,
}: {
  /** Week by week, seven days each; null for days still to come. */
  columns: HeatCell[][];
  today: string;
  label: string;
  /** The table for screen readers: a line a month, say. */
  rows: [string, string][];
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [active, setActive] = useActive<{ c: number; r: number }>(box);
  const cols = columns.length;
  const cell = Math.max(6, Math.min(16, Math.floor((width - LABEL_W - (cols - 1) * GAP) / Math.max(1, cols))));
  const pitch = cell + GAP;
  const height = TOP + 7 * pitch - GAP;

  // Month names over the first week each month starts in, when there is room.
  const months: { x: number; text: string }[] = [];
  let lastMonth = "";
  columns.forEach((week, c) => {
    const first = week.find((d) => d)?.date;
    if (!first) return;
    const month = first.slice(0, 7);
    if (month === lastMonth) return;
    lastMonth = month;
    const x = LABEL_W + c * pitch;
    const [y, m] = month.split("-").map(Number);
    if (months.length && x - months[months.length - 1].x < 26) return;
    months.push({ x, text: monthName.format(new Date(y, m - 1, 1)) });
  });

  const at = (c: number, r: number) => columns[c]?.[r] ?? null;
  const shown = active ? at(active.c, active.r) : null;

  function pointTo(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const c = Math.floor((e.clientX - rect.left - LABEL_W) / pitch);
    const r = Math.floor((e.clientY - rect.top - TOP) / pitch);
    if (c < 0 || r < 0 || c >= cols || r > 6 || !at(c, r)) return setActive(null);
    if (active?.c !== c || active?.r !== r) setActive({ c, r });
  }

  function keys(e: React.KeyboardEvent) {
    const from = active ?? findToday();
    if (!from) return;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const move = moves[e.key];
    if (e.key === "Escape") return setActive(null);
    if (!move) return;
    e.preventDefault();
    const next = { c: from.c + move[0], r: from.r + move[1] };
    if (at(next.c, next.r)) setActive(next);
  }

  function findToday(): { c: number; r: number } | null {
    for (let c = cols - 1; c >= 0; c -= 1) for (let r = 6; r >= 0; r -= 1) if (at(c, r)?.date === today) return { c, r };
    return null;
  }

  return (
    <div ref={box} className="relative" style={{ height }}>
      {width > 0 && (
        <svg
          width={Math.min(width, LABEL_W + cols * pitch)}
          height={height}
          role="img"
          aria-label={label}
          tabIndex={0}
          className="block rounded-sm font-sans outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
          onPointerMove={(e) => e.pointerType !== "touch" && pointTo(e)}
          onPointerDown={pointTo}
          onPointerLeave={(e) => e.pointerType !== "touch" && setActive(null)}
          onFocus={() => setActive(findToday())}
          onBlur={() => setActive(null)}
          onKeyDown={keys}
        >
          {months.map((m) => (
            <text key={m.x} x={m.x} y={10} className="fill-ink-3 text-[10.5px]">
              {m.text}
            </text>
          ))}
          {ROW_LETTERS.map((letter, r) =>
            letter ? (
              <text key={r} x={0} y={TOP + r * pitch + cell / 2} dy="0.32em" className="fill-ink-3 text-[10px]">
                {letter}
              </text>
            ) : null,
          )}
          {columns.map((week, c) =>
            week.map((d, r) =>
              d ? (
                <rect
                  key={d.date}
                  x={LABEL_W + c * pitch + (d.level === null ? 0.5 : 0)}
                  y={TOP + r * pitch + (d.level === null ? 0.5 : 0)}
                  width={d.level === null ? cell - 1 : cell}
                  height={d.level === null ? cell - 1 : cell}
                  rx={2}
                  className={levelClass(d.level)}
                />
              ) : null,
            ),
          )}
          {(() => {
            const mark = active ?? findToday();
            if (!mark) return null;
            return (
              <rect
                x={LABEL_W + mark.c * pitch - 1.5}
                y={TOP + mark.r * pitch - 1.5}
                width={cell + 3}
                height={cell + 3}
                rx={3}
                fill="none"
                strokeWidth={1.5}
                className={active ? "stroke-ink" : "stroke-ink-3"}
              />
            );
          })()}
        </svg>
      )}
      {shown && active && (
        <Tip x={LABEL_W + active.c * pitch + cell / 2} y={TOP + active.r * pitch} width={width}>
          {shown.tip}
        </Tip>
      )}
      <SrTable caption={label} head={["Month", "Done"]} rows={rows} />
    </div>
  );
}

/** The key under a heatmap. */
export function HeatLegend({ items }: { items: { level: HeatLevel; text: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-3 pointer-coarse:text-[12px]" aria-hidden>
      {items.map((item) => (
        <li key={item.text} className="flex items-center gap-1.5">
          <svg width={10} height={10} className="shrink-0">
            <rect x={item.level === null ? 0.5 : 0} y={item.level === null ? 0.5 : 0} width={item.level === null ? 9 : 10} height={item.level === null ? 9 : 10} rx={2} className={levelClass(item.level)} />
          </svg>
          {item.text}
        </li>
      ))}
    </ul>
  );
}
