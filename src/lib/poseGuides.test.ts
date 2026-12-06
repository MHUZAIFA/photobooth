import { describe, expect, it } from "vitest";
import { elbowFor, POSE_GUIDES, poseFigures } from "./poseGuides";

describe("pose figures", () => {
  it("builds one moving figure per person in every guide", () => {
    for (const [id, guide] of Object.entries(POSE_GUIDES)) {
      const figures = poseFigures(guide);
      expect(figures, id).toHaveLength(guide.figures.length);
      for (const f of figures) {
        for (const n of [f.target.lean, f.target.head, f.target.left.hand.x, f.target.right.hand.y]) expect(Number.isFinite(n), id).toBe(true);
      }
    }
  });
  it("puts each hand on the nearest person, in the right spot", () => {
    const [left, right] = poseFigures({
      figures: [
        { x: 30, y: 30, s: 1, tilt: 0 },
        { x: 70, y: 30, s: 1, tilt: 0 },
      ],
      hands: [{ x: 75, y: 50 }],
    });
    expect(left.target).toEqual(left.rest);
    const moved = [right.target.left.hand, right.target.right.hand];
    expect(moved).toContainEqual({ x: 5, y: 20 });
  });
  it("raises the elbow for hands above the head", () => {
    expect(elbowFor({ x: 10, y: -20 }, 1).y).toBeLessThan(elbowFor({ x: 10, y: 40 }, 1).y);
  });
});
