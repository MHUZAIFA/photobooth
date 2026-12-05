import { describe, expect, it } from "vitest";
import { clamp, computePageGeometry, coverSourceRect, fitWithin, normalizeCrop } from "./geometry";
import { getLayout, LAYOUTS } from "./layouts";

describe("normalizeCrop", () => {
  it("fills defaults and clamps out-of-range values", () => {
    expect(normalizeCrop(undefined)).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(normalizeCrop({ x: -1, y: 4, zoom: 99 })).toEqual({ x: 0, y: 1, zoom: 3 });
  });
  it("treats NaN as the minimum", () => {
    expect(clamp(Number.NaN, 0, 1)).toBe(0);
  });
});

describe("coverSourceRect", () => {
  it("crops a wide image to a square from the centre", () => {
    const r = coverSourceRect(2000, 1000, 100, 100, { x: 0.5, y: 0.5, zoom: 1 });
    expect(r).toEqual({ x: 500, y: 0, w: 1000, h: 1000 });
  });
  it("crops a tall image to a wide box", () => {
    const r = coverSourceRect(1000, 2000, 200, 100, { x: 0.5, y: 0, zoom: 1 });
    expect(r.w).toBe(1000);
    expect(r.h).toBe(500);
    expect(r.y).toBe(0);
  });
  it("zooms by shrinking the source area and keeps it inside the image", () => {
    const r = coverSourceRect(1000, 1000, 100, 100, { x: 1, y: 1, zoom: 2 });
    expect(r).toEqual({ x: 500, y: 500, w: 500, h: 500 });
    expect(r.x + r.w).toBeLessThanOrEqual(1000);
  });
});

describe("computePageGeometry", () => {
  it.each(LAYOUTS.map((l) => [l.id]))("%s: every slot sits inside the photo area without overlaps", (id) => {
    const layout = getLayout(id);
    const g = computePageGeometry(layout, 300);
    expect(g.width).toBe(Math.round(layout.widthIn * 300));
    expect(g.height).toBe(Math.round(layout.heightIn * 300));
    expect(g.slots).toHaveLength(layout.cells.length);
    for (const s of g.slots) {
      expect(s.w).toBeGreaterThan(0);
      expect(s.h).toBeGreaterThan(0);
      expect(s.x).toBeGreaterThanOrEqual(Math.floor(g.photoArea.x));
      expect(s.y).toBeGreaterThanOrEqual(Math.floor(g.photoArea.y));
      expect(s.x + s.w).toBeLessThanOrEqual(Math.ceil(g.photoArea.x + g.photoArea.w));
      expect(s.y + s.h).toBeLessThanOrEqual(Math.ceil(g.photoArea.y + g.photoArea.h));
    }
    for (let i = 0; i < g.slots.length; i++) {
      for (let j = i + 1; j < g.slots.length; j++) {
        const a = g.slots[i];
        const b = g.slots[j];
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap, `${id}: slots ${i} and ${j} overlap`).toBe(false);
      }
    }
  });
});

describe("fitWithin", () => {
  it("leaves small images alone", () => {
    expect(fitWithin(800, 600, 1800)).toEqual({ width: 800, height: 600 });
  });
  it("scales the longest edge down, keeping the ratio", () => {
    expect(fitWithin(4000, 3000, 1800)).toEqual({ width: 1800, height: 1350 });
    expect(fitWithin(3000, 4000, 1800)).toEqual({ width: 1350, height: 1800 });
  });
});
