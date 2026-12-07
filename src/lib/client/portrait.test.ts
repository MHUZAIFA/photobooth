import { describe, expect, it } from "vitest";
import { isEngineNote, personAlpha } from "./portrait";

describe("portrait mask", () => {
  it("keeps clear people fully sharp and clear background fully blurred", () => {
    const alpha = personAlpha(new Float32Array([0, 0.1, 0.95, 1]));
    expect([alpha[3], alpha[7], alpha[11], alpha[15]]).toEqual([0, 0, 255, 255]);
  });

  it("fades smoothly in between, so edges aren't cut out sharply", () => {
    const alpha = personAlpha(new Float32Array([0.3, 0.4, 0.5]));
    expect(alpha[3]).toBeGreaterThan(0);
    expect(alpha[3]).toBeLessThan(alpha[7]);
    expect(alpha[7]).toBeLessThan(alpha[11]);
    expect(alpha[11]).toBeLessThan(255);
  });
});

describe("engine notes", () => {
  it("recognises the engine's harmless status lines", () => {
    expect(isEngineNote("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.")).toBe(true);
    expect(
      isEngineNote(
        "W1207 05:14:41.123000 2333264 inference_feedback_manager.cc:121] Feedback manager requires a model with a single signature inference. Disabling support for feedback tensors.",
      ),
    ).toBe(true);
  });

  it("lets every other message through", () => {
    expect(isEngineNote("Portrait mode couldn't start")).toBe(false);
    expect(isEngineNote("INFO: something else")).toBe(false);
    expect(isEngineNote(new Error("W1207 boom"))).toBe(false);
  });
});
