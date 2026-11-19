"use client";

import { useRef } from "react";
import { SrTable, Tip, barPath, stepWithKeys, useActive, useWidth } from "@/components/charts/chart-kit";
import { cn } from "@/lib/utils";

export type BarDatum = {
  key: string;
  /** Null when there is nothing for that slot, like a night not logged. */
  value: number | null;
  /** Under the bar; empty to leave it unlabelled. */
  axis: string;
  /** For the tooltip and the table: "Mon, Nov 16". */
  name: string;
  /** "7h 40m". */
  display: string;
  /** A second line in the tooltip. */
  detail?: string;
};

export type Tick = { value: number; label: string; reference?: boolean };

const AXIS_W = 28;
const TOP = 10;
const BOTTOM = 20;

/**
 * One series of bars, gold, at most 24px wide with a 4px rounded top and a
 * gap between them. Gridlines are faint; a reference tick is dashed. Each bar
 * has a tooltip, by pointer, tap or the arrow keys.
 */
export function BarChart({
  data,
  max,
  ticks,
  label,
  head,
  height = 128,
  className,
}: {
  data: BarDatum[];
  max: number;
  ticks: Tick[];
  /** What the chart shows, for screen readers. */
  label: string;
  /** The table's column headings. */
  head: [string, string];
  height?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [active, setActive] = useActive<number>(box);
  const plotW = Math.max(0, width - AXIS_W);
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.min(24, Math.max(3, slot - Math.max(2, slot * 0.34)));
  const y = (v: number) => TOP + height - (Math.min(v, max) / max) * height;
  const total = TOP + height + BOTTOM;
  const centre = (i: number) => AXIS_W + i * slot + slot / 2;
  const shown = active === null ? null : data[active];

  return (
    <div ref={box} className={cn("relative", className)} style={{ height: total }}>
      {width > 0 && (
        <svg
          width={width}
          height={total}
          role="img"
          aria-label={label}
          tabIndex={0}
          className="block rounded-md font-sans outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
          onPointerLeave={(e) => e.pointerType !== "touch" && setActive(null)}
          onKeyDown={(e) => stepWithKeys(e, active, data.length, setActive)}
          onBlur={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t.value}>
              <line
                x1={AXIS_W}
                x2={width}
                y1={Math.round(y(t.value)) + 0.5}
                y2={Math.round(y(t.value)) + 0.5}
                className={t.reference ? "stroke-ink-3" : t.value === 0 ? "stroke-line-strong" : "stroke-line"}
                strokeDasharray={t.reference ? "3 3" : undefined}
              />
              <text x={AXIS_W - 6} y={y(t.value)} dy="0.32em" textAnchor="end" className={cn("tabular text-[10.5px]", t.reference ? "fill-ink-2" : "fill-ink-3")}>
                {t.label}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = centre(i) - barW / 2;
            const dim = active !== null && active !== i;
            if (d.value === null || d.value <= 0) {
              // Nothing logged: a stub on the baseline, so the gap reads as a gap.
              return <rect key={d.key} x={x} y={y(0) - 2} width={barW} height={2} className={cn("fill-line-strong", dim && "opacity-50")} />;
            }
            const top = y(d.value);
            return <path key={d.key} d={barPath(x, top, barW, y(0) - top)} className={cn("fill-gold transition-opacity", dim && "opacity-45")} />;
          })}
          {data.map((d, i) =>
            d.axis ? (
              <text key={d.key} x={centre(i)} y={TOP + height + 14} textAnchor="middle" className={cn("text-[10.5px]", active === i ? "fill-ink" : "fill-ink-3")}>
                {d.axis}
              </text>
            ) : null,
          )}
          {data.map((d, i) => (
            <rect
              key={d.key}
              x={AXIS_W + i * slot}
              y={0}
              width={slot}
              height={total}
              fill="transparent"
              onPointerEnter={(e) => e.pointerType !== "touch" && setActive(i)}
              onPointerDown={() => setActive(i)}
            />
          ))}
        </svg>
      )}
      {shown && active !== null && (
        <Tip x={centre(active)} y={shown.value ? y(shown.value) : y(0)} width={width}>
          <span className="font-medium">{shown.name}</span> <span className="tabular text-ink-2">{shown.display}</span>
          {shown.detail && <span className="block text-ink-3">{shown.detail}</span>}
        </Tip>
      )}
      <SrTable caption={label} head={head} rows={data.map((d) => [d.name, d.detail ? `${d.display}, ${d.detail}` : d.display])} />
    </div>
  );
}
