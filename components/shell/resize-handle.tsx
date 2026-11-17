"use client";

import { clamp } from "@/lib/ui-constants";
import { cn } from "@/lib/utils";

/**
 * A draggable edge for a docked panel. `edge` is the side of the panel the
 * handle sits on: "right" for the sidebar, "left" for the assistant.
 * Arrow keys resize it too.
 */
export function ResizeHandle({
  edge,
  value,
  min,
  max,
  onChange,
  label,
}: {
  edge: "left" | "right";
  value: number;
  min: number;
  max: number;
  onChange: (px: number) => void;
  label: string;
}) {
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const startX = event.clientX;
    const startValue = value;
    handle.setPointerCapture(event.pointerId);

    const move = (e: PointerEvent) => {
      const delta = e.clientX - startX;
      onChange(clamp(edge === "right" ? startValue + delta : startValue - delta, min, max));
    };
    const stop = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 48 : 16;
    const grow = edge === "right" ? "ArrowRight" : "ArrowLeft";
    const shrink = edge === "right" ? "ArrowLeft" : "ArrowRight";
    if (event.key === grow) onChange(clamp(value + step, min, max));
    else if (event.key === shrink) onChange(clamp(value - step, min, max));
    else return;
    event.preventDefault();
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className={cn(
        "absolute inset-y-0 z-10 w-[7px] cursor-col-resize touch-none outline-none transition-colors",
        "hover:bg-gold/30 focus-visible:bg-gold/50 active:bg-gold/50",
        edge === "right" ? "-right-1" : "-left-1",
      )}
    />
  );
}
