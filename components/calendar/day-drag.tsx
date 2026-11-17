"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Assignment } from "@/lib/data/types";

// Dragging an assignment onto another day. Works with a mouse (press and
// move) and with a finger (press and hold, then move, so an ordinary swipe
// still scrolls). Days are any element with data-drop-date="YYYY-MM-DD";
// the one under the pointer is highlighted and receives the drop. The
// editor's date buttons remain the way to move something without dragging.

type Drag = { item: Assignment; x: number; y: number; over: string | null };

type Pending = {
  item: Assignment;
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  started: boolean;
  timer: number | undefined;
};

type DragApi = {
  /** Starts watching a press on an item; it becomes a drag once it moves (mouse) or is held (touch). */
  press: (event: React.PointerEvent, item: Assignment) => void;
  /** The day under the pointer during a drag. */
  over: string | null;
  dragging: Assignment | null;
  /** True right after a drag ends, so the click that follows does not also open the item. */
  justDropped: () => boolean;
};

const DragContext = createContext<DragApi | null>(null);

export function useDayDrag(): DragApi {
  const api = useContext(DragContext);
  if (!api) throw new Error("useDayDrag needs a DayDragProvider");
  return api;
}

function dayAt(x: number, y: number): string | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop-date]");
  return el?.dataset.dropDate ?? null;
}

const HOLD_MS = 280;

export function DayDragProvider({ onDrop, children }: { onDrop: (item: Assignment, date: string) => void; children: React.ReactNode }) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const pending = useRef<Pending | null>(null);
  const droppedAt = useRef(0);
  const dropRef = useRef(onDrop);
  useEffect(() => {
    dropRef.current = onDrop;
  });

  const end = useCallback(() => {
    if (pending.current?.timer) window.clearTimeout(pending.current.timer);
    pending.current = null;
    setDrag(null);
    document.documentElement.style.removeProperty("cursor");
  }, []);

  useEffect(() => {
    function move(e: PointerEvent) {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointerId) return;
      const moved = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
      if (!p.started) {
        if (p.touch) {
          // Moving before the hold completes is a scroll, not a drag.
          if (moved > 10) end();
          return;
        }
        if (moved < 5) return;
        p.started = true;
        document.documentElement.style.cursor = "grabbing";
      }
      setDrag({ item: p.item, x: e.clientX, y: e.clientY, over: dayAt(e.clientX, e.clientY) });
    }

    function up(e: PointerEvent) {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointerId) return;
      if (p.started) {
        droppedAt.current = Date.now();
        const target = dayAt(e.clientX, e.clientY);
        if (target && target !== p.item.due_date) dropRef.current(p.item, target);
      }
      end();
    }

    function cancel(e: PointerEvent) {
      if (pending.current && e.pointerId === pending.current.pointerId) end();
    }

    // While dragging with a finger, keep the page from scrolling under it.
    function touchMove(e: TouchEvent) {
      if (pending.current?.started) e.preventDefault();
    }

    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && pending.current) end();
    }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    document.addEventListener("touchmove", touchMove, { passive: false });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      document.removeEventListener("touchmove", touchMove);
    };
  }, [end]);

  const press = useCallback((event: React.PointerEvent, item: Assignment) => {
    if (event.button !== 0 || pending.current) return;
    const touch = event.pointerType !== "mouse";
    const p: Pending = { item, pointerId: event.pointerId, touch, startX: event.clientX, startY: event.clientY, started: false, timer: undefined };
    if (touch) {
      p.timer = window.setTimeout(() => {
        if (pending.current !== p) return;
        p.started = true;
        navigator.vibrate?.(12);
        setDrag({ item, x: p.startX, y: p.startY, over: dayAt(p.startX, p.startY) });
      }, HOLD_MS);
    }
    pending.current = p;
  }, []);

  const api: DragApi = {
    press,
    over: drag?.over ?? null,
    dragging: drag?.item ?? null,
    justDropped: () => Date.now() - droppedAt.current < 400,
  };

  return (
    <DragContext value={api}>
      {children}
      {drag &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-[60] max-w-56 truncate rounded-md border border-gold-line bg-panel px-2.5 py-1.5 text-[12.5px] text-ink shadow-[0_8px_24px_rgb(0_0_0/0.6)]"
            style={{ left: drag.x + 12, top: drag.y + 12 }}
          >
            {drag.item.title}
          </div>,
          document.body,
        )}
    </DragContext>
  );
}
