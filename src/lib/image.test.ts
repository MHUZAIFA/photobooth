import { describe, expect, it } from "vitest";
import { centerCrop, downscaleSteps, MAX_PHOTO_EDGE, MAX_UPLOAD_BYTES } from "./image";

describe("photo pipeline", () => {
  it("keeps photos up to 4K and uploads under the host's request limit", () => {
    expect(MAX_PHOTO_EDGE).toBe(3840);
    expect(MAX_UPLOAD_BYTES).toBeLessThan(4.5 * 1024 * 1024);
  });

  it("shrinks big photos in halving steps, ending exactly on the target", () => {
    expect(downscaleSteps(8000, 6000, { width: 1000, height: 750 })).toEqual([
      { width: 4000, height: 3000 },
      { width: 2000, height: 1500 },
      { width: 1000, height: 750 },
    ]);
  });

  it("draws in one step when the photo is already close to size", () => {
    expect(downscaleSteps(4032, 3024, { width: 3840, height: 2880 })).toEqual([{ width: 3840, height: 2880 }]);
    expect(downscaleSteps(1920, 1080, { width: 1920, height: 1080 })).toEqual([{ width: 1920, height: 1080 }]);
  });

  it("cuts a sensor still to the preview's shape from the middle", () => {
    expect(centerCrop(4000, 3000, 16 / 9)).toEqual({ x: 0, y: 375, width: 4000, height: 2250 });
    expect(centerCrop(4000, 3000, 1)).toEqual({ x: 500, y: 0, width: 3000, height: 3000 });
    expect(centerCrop(3000, 4000, 3 / 4)).toEqual({ x: 0, y: 0, width: 3000, height: 4000 });
  });
});
