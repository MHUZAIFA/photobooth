import { describe, expect, it } from "vitest";
import { boothReducer, filledCount, initialBoothState, usesPro, type SlotPhoto } from "./state";

const photo = (url: string): SlotPhoto => ({
  url,
  width: 100,
  height: 100,
  crop: { x: 0.5, y: 0.5, zoom: 1 },
  version: null,
  blob: new Blob(),
});

describe("booth reducer", () => {
  it("starts empty on the classic strip", () => {
    const s = initialBoothState();
    expect(s.layoutId).toBe("classic-strip");
    expect(s.slots).toEqual([null, null, null, null]);
    expect(filledCount(s)).toBe(0);
  });

  it("keeps photos in order when switching layouts", () => {
    let s = initialBoothState();
    s = boothReducer(s, { type: "photo", index: 0, photo: photo("a") });
    s = boothReducer(s, { type: "photo", index: 3, photo: photo("d") });
    s = boothReducer(s, { type: "layout", layoutId: "split-duo" });
    expect(s.slots.map((x) => x?.url ?? null)).toEqual(["a", null]);
    s = boothReducer(s, { type: "layout", layoutId: "side-by-side" });
    expect(s.slots).toHaveLength(8);
  });

  it("clamps crops and ignores crops on empty squares", () => {
    let s = boothReducer(initialBoothState(), { type: "photo", index: 1, photo: photo("b") });
    s = boothReducer(s, { type: "crop", index: 1, crop: { zoom: 10, x: -3 } });
    expect(s.slots[1]?.crop).toEqual({ x: 0, y: 0.5, zoom: 3 });
    const same = boothReducer(s, { type: "crop", index: 0, crop: { zoom: 2 } });
    expect(same).toBe(s);
  });

  it("ignores out-of-range indexes", () => {
    const s = initialBoothState();
    expect(boothReducer(s, { type: "photo", index: 9, photo: photo("x") })).toBe(s);
    expect(boothReducer(s, { type: "active", index: -1 })).toBe(s);
  });

  it("tracks upload state and server version", () => {
    let s = boothReducer(initialBoothState(), { type: "photo", index: 0, photo: { ...photo("a"), uploading: true } });
    s = boothReducer(s, { type: "uploading", index: 0, uploading: false, version: "v1" });
    expect(s.slots[0]).toMatchObject({ uploading: false, version: "v1" });
  });

  it("knows when a setup needs Pro", () => {
    const s = initialBoothState();
    expect(usesPro(s)).toBe(false);
    expect(usesPro(boothReducer(s, { type: "settings", patch: { frameId: "midnight" } }))).toBe(true);
    expect(usesPro(boothReducer(s, { type: "layout", layoutId: "grid-2x3" }))).toBe(true);
  });
});
