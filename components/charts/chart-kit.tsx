"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { cn } from "@/lib/utils";

// The pieces every Level Up chart is made of: its measured width, the mark
// being pointed at, the tooltip, and a table that says the same thing for a
// screen reader. Charts are drawn by hand in SVG: gold marks, recessive grid,
// text in the text colours.

/** The element's width in pixels, kept current as it resizes. 0 until measured. */
export function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The observer reports the starting size too, as soon as it starts watching.
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/**
 * Which mark is being pointed at. A mouse leaving the chart clears it; on a
 * touch screen a tap shows it and a tap anywhere else clears it.
 */
export function useActive<T>(ref: React.RefObject<HTMLElement | null>) {
  const [active, setActive] = useState<T | null>(null);
  useEffect(() => {
    if (active === null) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [active, ref]);
  return [active, setActive] as const;
}

/** A tooltip above a point in the chart, kept inside the chart's edges. */
export function Tip({ x, y, width, children }: { x: number; y: number; width: number; children: React.ReactNode }) {
  const side = x < width * 0.22 ? "left" : x > width * 0.78 ? "right" : "middle";
  return (
    <div
      aria-hidden
      data-tip
      className={cn(
        "pointer-events-none absolute z-10 -translate-y-full rounded-md border border-line-strong bg-side px-2 py-1 text-[11.5px] leading-snug whitespace-nowrap text-ink shadow-[0_4px_14px_rgb(0_0_0/0.55)]",
        side === "middle" && "-translate-x-1/2",
        side === "right" && "-translate-x-full",
      )}
      style={{ left: side === "left" ? Math.max(0, x - 10) : side === "right" ? Math.min(width, x + 10) : x, top: y - 8 }}
    >
      {children}
    </div>
  );
}

/** A bar's outline: its data end rounded, square where it meets the baseline. */
export function barPath(x: number, y: number, w: number, h: number, r = 4): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  const base = y + h;
  return `M${x},${base}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${base}Z`;
}

/**
 * The chart's data as a table, for screen readers only. The clipping box is a
 * div: a table ignores the 1px size that hides it and would widen the page.
 */
export function SrTable({ caption, head, rows }: { caption: string; head: [string, string]; rows: [string, string][] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{head[0]}</th>
            <th scope="col">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b], i) => (
            <tr key={i}>
              <th scope="row">{a}</th>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Moves a pointed-at index with the arrow keys, for a chart that has focus. */
export function stepWithKeys(e: React.KeyboardEvent, current: number | null, count: number, set: (i: number | null) => void) {
  if (!count) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    const from = current ?? count - 1;
    set(Math.min(count - 1, Math.max(0, from + (e.key === "ArrowLeft" ? -1 : 1))));
  } else if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    set(e.key === "Home" ? 0 : count - 1);
  } else if (e.key === "Escape") {
    set(null);
  }
}
