export interface GuideFigure {
  x: number;
  y: number;
  s: number;
  tilt: number;
}

export interface GuideHand {
  x: number;
  y: number;
}

export interface PoseGuide {
  figures: GuideFigure[];
  hands: GuideHand[];
}

const fig = (x: number, y = 40, s = 1, tilt = 0): GuideFigure => ({ x, y, s, tilt });
const solo = (o: Partial<GuideFigure> = {}) => [fig(o.x ?? 50, o.y ?? 40, o.s ?? 1, o.tilt ?? 0)];
const pair = (tiltA = 0, tiltB = 0, gap = 17, y = 42) => [fig(50 - gap, y, 0.85, tiltA), fig(50 + gap, y, 0.85, tiltB)];
const trio = (spread = 25, y = 44) => [fig(50 - spread, y, 0.72), fig(50, y - 4, 0.72), fig(50 + spread, y, 0.72)];

export const POSE_GUIDES: Record<string, PoseGuide> = {
  "finger-heart": { figures: solo({ tilt: -8 }), hands: [{ x: 67, y: 52 }] },
  "cheek-squish": { figures: solo(), hands: [{ x: 37, y: 45 }, { x: 63, y: 45 }] },
  "peace-chin": { figures: solo({ y: 37 }), hands: [{ x: 50, y: 60 }] },
  "flower-face": { figures: solo(), hands: [{ x: 35, y: 50 }, { x: 65, y: 50 }] },
  "big-heart": { figures: solo({ y: 50, s: 0.85 }), hands: [{ x: 41, y: 14 }, { x: 59, y: 14 }] },
  "serious-then": { figures: solo(), hands: [] },
  "over-shoulder": { figures: solo({ x: 56, tilt: 10 }), hands: [] },
  "chin-rest": { figures: solo({ y: 36 }), hands: [{ x: 50, y: 58 }] },
  "hair-flip": { figures: solo({ tilt: -16 }), hands: [] },
  peek: { figures: solo(), hands: [{ x: 42, y: 38 }, { x: 58, y: 38 }] },
  "laugh-away": { figures: solo({ x: 47, tilt: 12 }), hands: [] },
  "close-up": { figures: solo({ y: 52, s: 1.8 }), hands: [] },
  "duo-heart": { figures: pair(), hands: [{ x: 46, y: 56 }, { x: 54, y: 56 }] },
  forehead: { figures: pair(16, -16, 11), hands: [] },
  whisper: { figures: pair(12, -4, 14), hands: [] },
  "cheek-kiss": { figures: pair(18, 0, 12), hands: [] },
  "back-to-back": { figures: pair(-6, 6, 20, 38), hands: [] },
  "squish-each": { figures: pair(), hands: [{ x: 22, y: 46 }, { x: 78, y: 46 }] },
  "pile-up": { figures: [fig(50, 20, 0.62), fig(50, 40, 0.68), fig(50, 60, 0.74)], hands: [] },
  scream: { figures: trio(), hands: [{ x: 14, y: 18 }, { x: 50, y: 10 }, { x: 86, y: 18 }] },
  "one-normal": { figures: trio(), hands: [] },
  point: { figures: trio(), hands: [{ x: 38, y: 58 }, { x: 62, y: 58 }] },
  "row-peace": { figures: trio(), hands: [{ x: 25, y: 66 }, { x: 50, y: 62 }, { x: 75, y: 66 }] },
  "group-hug": { figures: trio(17), hands: [] },
  "apart-heart": { figures: solo({ x: 44 }), hands: [{ x: 78, y: 50 }] },
  "apart-phone": { figures: solo({ x: 46, tilt: -6 }), hands: [{ x: 63, y: 42 }] },
  "apart-reach": { figures: solo({ x: 40 }), hands: [{ x: 86, y: 58 }] },
  "apart-mirror": { figures: solo(), hands: [] },
  "apart-toast": { figures: solo({ x: 44 }), hands: [{ x: 76, y: 58 }] },
  "apart-lean": { figures: solo({ x: 56, tilt: 16 }), hands: [] },
};

export function getPoseGuide(poseId: string): PoseGuide | null {
  return POSE_GUIDES[poseId] ?? null;
}

export function figurePaths(f: GuideFigure): { head: { cx: number; cy: number; rx: number; ry: number; rotate: string }; body: string } {
  const { x, y, s } = f;
  const neck = y + 13 * s;
  const shoulder = y + 22 * s;
  const w = 27 * s;
  const body = [
    `M ${x - w} 101`,
    `C ${x - w} ${shoulder + 6 * s} ${x - 16 * s} ${shoulder - 2 * s} ${x - 6 * s} ${neck}`,
    `L ${x + 6 * s} ${neck}`,
    `C ${x + 16 * s} ${shoulder - 2 * s} ${x + w} ${shoulder + 6 * s} ${x + w} 101`,
    "Z",
  ].join(" ");
  return { head: { cx: x, cy: y, rx: 9 * s, ry: 11.5 * s, rotate: `rotate(${f.tilt} ${x} ${y + 10 * s})` }, body };
}
