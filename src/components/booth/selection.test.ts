import { describe, expect, it } from "vitest";
import { markSelectionForRestore, rememberSelection, takeSelectionToRestore } from "./selection";
import { initialBoothState } from "./state";

describe("strip selection after sign-out", () => {
  const settings = { ...initialBoothState("classic-strip").settings, caption: "us", filter: "disposable" as const };

  it("only restores after sign-out, and only once", () => {
    rememberSelection({ layoutId: "classic-strip", settings, mode: "apart" });
    expect(takeSelectionToRestore()).toBeNull();
    markSelectionForRestore();
    const restored = takeSelectionToRestore();
    expect(restored?.layoutId).toBe("classic-strip");
    expect(restored?.mode).toBe("apart");
    expect(restored?.settings.caption).toBe("us");
    expect(restored?.settings.filter).toBe("disposable");
    expect(takeSelectionToRestore()).toBeNull();
  });

  it("falls back to safe defaults for unknown saved values", () => {
    rememberSelection({ layoutId: "nope", settings: { ...settings, frameId: "gone", filter: "bad" as never }, mode: "x" as never });
    markSelectionForRestore();
    const restored = takeSelectionToRestore();
    const base = initialBoothState(restored!.layoutId).settings;
    expect(restored?.settings.frameId).toBe(base.frameId);
    expect(restored?.settings.filter).toBe(base.filter);
    expect(restored?.mode).toBe("together");
  });

  it("does nothing when there is nothing saved", () => {
    markSelectionForRestore();
    expect(takeSelectionToRestore()).toBeNull();
  });
});
