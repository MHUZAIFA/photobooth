"use client";

import { useRef } from "react";

export type SwipeDirection = "left" | "right" | "up" | "down";

const MIN_DISTANCE = 56;
const MAX_MS = 600;

/** True when the touch began inside something that scrolls sideways or takes text, so its own gesture wins. */
function startsInScroller(target: EventTarget | null, root: HTMLElement): boolean {
  for (let el = target as HTMLElement | null; el && el !== root; el = el.parentElement) {
    if (el.matches("input, textarea, select, [data-no-swipe]")) return true;
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== "visible") return true;
  }
  return false;
}

/** Touch swipe detection as pointer handlers; mouse input is ignored so desktop clicks and drags stay untouched. */
export function useSwipe(onSwipe: (direction: SwipeDirection) => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      start.current = e.pointerType === "mouse" || startsInScroller(e.target, e.currentTarget) ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp };
    },
    onPointerUp(e: React.PointerEvent<HTMLElement>) {
      const s = start.current;
      start.current = null;
      if (!s || e.timeStamp - s.t > MAX_MS) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < MIN_DISTANCE) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? "left" : "right");
      else if (Math.abs(dy) > Math.abs(dx) * 1.5) onSwipe(dy < 0 ? "up" : "down");
    },
    onPointerCancel() {
      start.current = null;
    },
  };
}
