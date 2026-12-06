import { describe, expect, it } from "vitest";
import { clampView, MAX_SCALE, zoomAt } from "./useZoomPan";

const box = { width: 200, height: 400 };

describe("zoom and pan maths", () => {
  it("keeps the point under the fingers still while zooming", () => {
    const v = zoomAt({ scale: 1, x: 0, y: 0 }, 2, { x: 50, y: -40 });
    expect(v).toEqual({ scale: 2, x: -50, y: 40 });
    const back = zoomAt(v, 1, { x: 50, y: -40 });
    expect(back.scale).toBe(1);
    expect(back.x).toBeCloseTo(0);
    expect(back.y).toBeCloseTo(0);
  });
  it("never zooms past the limits", () => {
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 99, { x: 0, y: 0 }).scale).toBe(MAX_SCALE);
    expect(zoomAt({ scale: 2, x: 0, y: 0 }, 0.1, { x: 0, y: 0 }).scale).toBe(1);
  });
  it("stops the picture from being dragged off screen", () => {
    expect(clampView({ scale: 2, x: 500, y: -500 }, box)).toEqual({ scale: 2, x: 100, y: -200 });
    const flat = clampView({ scale: 1, x: 30, y: 30 }, box);
    expect(Math.abs(flat.x) + Math.abs(flat.y)).toBe(0);
  });
});
