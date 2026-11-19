"use client";

import { useRef } from "react";
import { SrTable, Tip, stepWithKeys, useActive, useWidth } from "@/components/charts/chart-kit";
import { formatShortDate } from "@/lib/dates";
import { fromISODate } from "@/lib/domain/local-date";
import { cn } from "@/lib/utils";

const TOP = 14;
const BOTTOM = 20;
const SIDE = 6;

/**
 * A value kept by hand, over time: it holds until the next update, so the
 * line steps. The last value runs on to today. A dashed line marks the
 * target. A crosshair and tooltip follow the pointer; the arrow keys step
 * through the updates.
 */
export function ValueLine({
  points,
  today,
  target,
  targetLabel,
  format,
  label,
  height = 96,
}: {
  /** Oldest first, at least one. */
  points: { day: string; value: number }[];
  today: string;
  target: number | null;
  targetLabel: string;
  format: (n: number) => string;
  label: string;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [active, setActive] = useActive<number>(box);
  const first = fromISODate(points[0].day).getTime();
  const lastDay = points[points.length - 1].day > today ? points[points.length - 1].day : today;
  const span = Math.max(86_400_000, fromISODate(lastDay).getTime() - first);
  const plotW = Math.max(0, width - SIDE * 2);
  const x = (day: string) => SIDE + ((fromISODate(day).getTime() - first) / span) * plotW;
  const top = Math.max(target ?? 0, ...points.map((p) => p.value)) * 1.08 || 1;
  const y = (v: number) => TOP + height - (Math.max(0, v) / top) * height;
  const total = TOP + height + BOTTOM;

  let line = `M${x(points[0].day)},${y(points[0].value)}`;
  for (let i = 1; i < points.length; i += 1) line += `H${x(points[i].day)}V${y(points[i].value)}`;
  line += `H${x(lastDay)}`;
  const area = `${line}V${y(0)}H${x(points[0].day)}Z`;
  const current = points[points.length - 1];
  // Resting, the marker sits at the end of the line: the value now. Pointed at, it moves to that update.
  const shown = active === null ? { day: lastDay, value: current.value } : points[active];

  function pointTo(e: React.PointerEvent<SVGSVGElement>) {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < points.length; i += 1) if (Math.abs(x(points[i].day) - at) < Math.abs(x(points[best].day) - at)) best = i;
    if (best !== active) setActive(best);
  }

  return (
    <div ref={box} className="relative" style={{ height: total }}>
      {width > 0 && (
        <svg
          width={width}
          height={total}
          role="img"
          aria-label={label}
          tabIndex={0}
          className="block rounded-md font-sans outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
          onPointerMove={(e) => e.pointerType !== "touch" && pointTo(e)}
          onPointerDown={pointTo}
          onPointerLeave={(e) => e.pointerType !== "touch" && setActive(null)}
          onKeyDown={(e) => stepWithKeys(e, active, points.length, setActive)}
          onBlur={() => setActive(null)}
        >
          <line x1={0} x2={width} y1={Math.round(y(0)) + 0.5} y2={Math.round(y(0)) + 0.5} className="stroke-line-strong" />
          {target !== null && (
            <g>
              <line x1={0} x2={width} y1={Math.round(y(target)) + 0.5} y2={Math.round(y(target)) + 0.5} className="stroke-ink-3" strokeDasharray="3 3" />
              <text x={width} y={y(target) - 4} textAnchor="end" className="fill-ink-2 text-[10.5px]">
                {targetLabel}
              </text>
            </g>
          )}
          <path d={area} className="fill-gold/10" />
          <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-gold" />
          {active !== null && <line x1={x(shown.day)} x2={x(shown.day)} y1={TOP} y2={y(0)} className="stroke-ink-4" />}
          <circle cx={x(shown.day)} cy={y(shown.value)} r={4} strokeWidth={2} className={cn("fill-gold stroke-panel")} />
          <text x={SIDE} y={TOP + height + 14} className="fill-ink-3 text-[10.5px]">
            {formatShortDate(fromISODate(points[0].day))}
          </text>
          <text x={width - SIDE} y={TOP + height + 14} textAnchor="end" className="fill-ink-3 text-[10.5px]">
            Today
          </text>
        </svg>
      )}
      {active !== null && (
        <Tip x={x(shown.day)} y={y(shown.value)} width={width}>
          <span className="font-medium">{formatShortDate(fromISODate(shown.day))}</span> <span className="tabular text-ink-2">{format(shown.value)}</span>
        </Tip>
      )}
      <SrTable caption={label} head={["Day", "Value"]} rows={points.map((p) => [formatShortDate(fromISODate(p.day)), format(p.value)])} />
      <span className="sr-only">Now {format(current.value)}.</span>
    </div>
  );
}
