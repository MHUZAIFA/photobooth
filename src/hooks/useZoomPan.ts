"use client";

import { useCallback, useRef, useState } from "react";

export interface View {
  scale: number;
  x: number;
  y: number;
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 6;
const DOUBLE_TAP_MS = 280;
const DOUBLE_TAP_SCALE = 2.5;
const IDENTITY: View = { scale: 1, x: 0, y: 0 };

const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Keeps the zoomed content from being dragged entirely out of its box. */
export function clampView(v: View, box: { width: number; height: number }): View {
  const scale = clampScale(v.scale);
  const maxX = (box.width * (scale - 1)) / 2;
  const maxY = (box.height * (scale - 1)) / 2;
  return {
    scale,
    x: Math.min(maxX, Math.max(-maxX, v.x)),
    y: Math.min(maxY, Math.max(-maxY, v.y)),
  };
}

/** Zooms around a point (relative to the box centre) so whatever is under the fingers stays put. */
export function zoomAt(v: View, nextScale: number, point: { x: number; y: number }): View {
  const scale = clampScale(nextScale);
  const k = scale / v.scale;
  return {
    scale,
    x: point.x - (point.x - v.x) * k,
    y: point.y - (point.y - v.y) * k,
  };
}

const DRAG_SLOP = 6;

interface Options {
  /** Swipe down while not zoomed calls this (full-screen viewers). */
  onDismiss?: () => void;
  /**
   * For zooming content that stays interactive: no double-tap, taps still reach the content,
   * and one-finger drags starting on `[data-no-pan]` are left to the content.
   */
  inline?: boolean;
}

/**
 * Pinch to zoom, drag to pan, double-tap or double-click to toggle zoom, wheel/trackpad to zoom.
 * Returns pointer handlers for the box and the current transform for its content.
 */
export function useZoomPan({ onDismiss, inline = false }: Options = {}) {
  const [view, setView] = useState<View>(IDENTITY);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    view: View;
    dist: number;
    mid: { x: number; y: number };
    startY: number;
  } | null>(null);
  const lastTap = useRef(0);
  const dragged = useRef(false);
  const ignored = useRef(new Set<number>());
  const [pullDown, setPullDown] = useState(0);

  const local = (el: HTMLElement, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    return {
      x: x - r.left - r.width / 2,
      y: y - r.top - r.height / 2,
      box: { width: r.width, height: r.height },
    };
  };

  const begin = (el: HTMLElement, current: View) => {
    const pts = [...pointers.current.values()];
    const a = pts[0];
    const b = pts[1] ?? a;
    const mid = local(el, (a.x + b.x) / 2, (a.y + b.y) / 2);
    gesture.current = {
      view: current,
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      mid,
      startY: a.y,
    };
  };

  const reset = useCallback(() => setView(IDENTITY), []);

  const handlers = {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (inline && pointers.current.size === 0 && (e.target as Element).closest("[data-no-pan]")) ignored.current.add(e.pointerId);
      if (!inline) e.currentTarget.setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 1) dragged.current = false;
      begin(e.currentTarget, view);
      if (!inline && pointers.current.size === 1) {
        const now = e.timeStamp;
        if (now - lastTap.current < DOUBLE_TAP_MS) {
          const p = local(e.currentTarget, e.clientX, e.clientY);
          setView((v) => (v.scale > 1 ? IDENTITY : clampView(zoomAt(v, DOUBLE_TAP_SCALE, p), p.box)));
          lastTap.current = 0;
          gesture.current = null;
          return;
        }
        lastTap.current = now;
      }
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      if (!pointers.current.has(e.pointerId) || !gesture.current) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gesture.current;
      const pts = [...pointers.current.values()];
      const el = e.currentTarget;
      if (pts.length >= 2) {
        dragged.current = true;
        const [a, b] = pts;
        const mid = local(el, (a.x + b.x) / 2, (a.y + b.y) / 2);
        const zoomed = zoomAt(g.view, g.view.scale * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist), g.mid);
        setView(
          clampView(
            {
              ...zoomed,
              x: zoomed.x + mid.x - g.mid.x,
              y: zoomed.y + mid.y - g.mid.y,
            },
            mid.box,
          ),
        );
        return;
      }
      if (ignored.current.has(e.pointerId)) return;
      const p = local(el, pts[0].x, pts[0].y);
      if (!dragged.current && Math.hypot(p.x - g.mid.x, p.y - g.mid.y) < DRAG_SLOP) return;
      if (g.view.scale <= 1) {
        if (onDismiss && e.pointerType !== "mouse") setPullDown(Math.max(0, pts[0].y - g.startY));
        return;
      }
      dragged.current = true;
      if (inline && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      setView(
        clampView(
          {
            ...g.view,
            x: g.view.x + p.x - g.mid.x,
            y: g.view.y + p.y - g.mid.y,
          },
          p.box,
        ),
      );
    },
    onPointerUp(e: React.PointerEvent<HTMLElement>) {
      pointers.current.delete(e.pointerId);
      ignored.current.delete(e.pointerId);
      if (pullDown > 120) onDismiss?.();
      setPullDown(0);
      if (pointers.current.size > 0) begin(e.currentTarget, view);
      else gesture.current = null;
    },
    onPointerCancel(e: React.PointerEvent<HTMLElement>) {
      pointers.current.delete(e.pointerId);
      ignored.current.delete(e.pointerId);
      gesture.current = null;
      setPullDown(0);
    },
    onWheel(e: React.WheelEvent<HTMLElement>) {
      const p = local(e.currentTarget, e.clientX, e.clientY);
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002));
      setView((v) => clampView(zoomAt(v, v.scale * factor, p), p.box));
    },
    onClickCapture(e: React.MouseEvent<HTMLElement>) {
      if (!dragged.current) return;
      dragged.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  const zoomBy = useCallback(
    (factor: number) =>
      setView((v) => {
        const scale = clampScale(v.scale * factor);
        if (scale <= 1) return IDENTITY;
        const k = scale / v.scale;
        return { scale, x: v.x * k, y: v.y * k };
      }),
    [],
  );

  return { view, handlers, reset, zoomBy, pullDown };
}
