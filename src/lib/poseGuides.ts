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

/** What the hands are doing once they reach the pose. */
export type Gesture = "open" | "peace" | "point" | "fist" | "mini-heart" | "half-heart" | "phone" | "cup";

export interface PoseGuide {
  figures: GuideFigure[];
  hands: GuideHand[];
  gesture?: Gesture;
}

const fig = (x: number, y = 40, s = 1, tilt = 0): GuideFigure => ({ x, y, s, tilt });
const solo = (o: Partial<GuideFigure> = {}) => [fig(o.x ?? 50, o.y ?? 40, o.s ?? 1, o.tilt ?? 0)];
const pair = (tiltA = 0, tiltB = 0, gap = 17, y = 42) => [fig(50 - gap, y, 0.85, tiltA), fig(50 + gap, y, 0.85, tiltB)];
const trio = (spread = 25, y = 44) => [fig(50 - spread, y, 0.72), fig(50, y - 4, 0.72), fig(50 + spread, y, 0.72)];

export const POSE_GUIDES: Record<string, PoseGuide> = {
  "finger-heart": { figures: solo({ tilt: -8 }), hands: [{ x: 67, y: 52 }], gesture: "mini-heart" },
  "cheek-squish": {
    figures: solo(),
    hands: [
      { x: 37, y: 45 },
      { x: 63, y: 45 },
    ],
    gesture: "open",
  },
  "peace-chin": { figures: solo({ y: 37 }), hands: [{ x: 50, y: 60 }], gesture: "peace" },
  "flower-face": {
    figures: solo(),
    hands: [
      { x: 35, y: 50 },
      { x: 65, y: 50 },
    ],
    gesture: "open",
  },
  "big-heart": {
    figures: solo({ y: 58, s: 0.8 }),
    hands: [
      { x: 42, y: 24 },
      { x: 58, y: 24 },
    ],
    gesture: "half-heart",
  },
  "serious-then": { figures: solo(), hands: [] },
  "over-shoulder": { figures: solo({ x: 56, tilt: 10 }), hands: [] },
  "chin-rest": { figures: solo({ y: 36 }), hands: [{ x: 50, y: 58 }], gesture: "fist" },
  "hair-flip": { figures: solo({ tilt: -16 }), hands: [] },
  peek: {
    figures: solo(),
    hands: [
      { x: 42, y: 38 },
      { x: 58, y: 38 },
    ],
    gesture: "open",
  },
  "laugh-away": { figures: solo({ x: 47, tilt: 12 }), hands: [] },
  "close-up": { figures: solo({ y: 52, s: 1.8 }), hands: [] },
  "duo-heart": {
    figures: pair(),
    hands: [
      { x: 46, y: 56 },
      { x: 54, y: 56 },
    ],
    gesture: "half-heart",
  },
  forehead: { figures: pair(16, -16, 11), hands: [] },
  whisper: { figures: pair(12, -4, 14), hands: [] },
  "cheek-kiss": { figures: pair(18, 0, 12), hands: [] },
  "back-to-back": { figures: pair(-6, 6, 20, 38), hands: [] },
  "squish-each": {
    figures: pair(),
    hands: [
      { x: 22, y: 46 },
      { x: 78, y: 46 },
    ],
    gesture: "open",
  },
  "pile-up": { figures: [fig(50, 20, 0.62), fig(50, 40, 0.68), fig(50, 60, 0.74)], hands: [] },
  scream: {
    figures: trio(),
    hands: [
      { x: 14, y: 18 },
      { x: 50, y: 10 },
      { x: 86, y: 18 },
    ],
    gesture: "open",
  },
  "one-normal": { figures: trio(), hands: [] },
  point: {
    figures: trio(),
    hands: [
      { x: 38, y: 58 },
      { x: 62, y: 58 },
    ],
    gesture: "point",
  },
  "row-peace": {
    figures: trio(),
    hands: [
      { x: 25, y: 66 },
      { x: 50, y: 62 },
      { x: 75, y: 66 },
    ],
    gesture: "peace",
  },
  "group-hug": { figures: trio(17), hands: [] },
  "apart-heart": { figures: solo({ x: 44 }), hands: [{ x: 78, y: 50 }], gesture: "half-heart" },
  "apart-phone": { figures: solo({ x: 46, tilt: -6 }), hands: [{ x: 63, y: 42 }], gesture: "phone" },
  "apart-reach": { figures: solo({ x: 40 }), hands: [{ x: 86, y: 58 }], gesture: "open" },
  "apart-mirror": { figures: solo(), hands: [] },
  "apart-toast": { figures: solo({ x: 44 }), hands: [{ x: 76, y: 58 }], gesture: "cup" },
  "apart-lean": { figures: solo({ x: 56, tilt: 16 }), hands: [] },
};

export function getPoseGuide(poseId: string): PoseGuide | null {
  return POSE_GUIDES[poseId] ?? null;
}

export interface Point {
  x: number;
  y: number;
}

export interface Arm {
  elbow: Point;
  hand: Point;
}

/** One body position, in figure units: head centre at 0,0, a head about 23 units tall. */
export interface Stance {
  lean: number;
  head: number;
  left: Arm;
  right: Arm;
}

export interface Figure {
  x: number;
  y: number;
  s: number;
  rest: Stance;
  target: Stance;
  /** The hand shape on arms that move into the pose; resting arms keep a plain hand. */
  gesture: Gesture | null;
  posed: { left: boolean; right: boolean };
  /** Which way (on screen) each posed hand faces: toward the other hands, or out from its own body when it's alone. */
  toward: { left: -1 | 1; right: -1 | 1 };
}

export const SHOULDER = { x: 18, y: 24 };
export const HIP_PIVOT = { x: 0, y: 92 };
export const NECK_PIVOT = { x: 0, y: 11 };

const restArm = (side: -1 | 1): Arm => ({ elbow: { x: side * 23, y: 52 }, hand: { x: side * 22, y: 78 } });
const REST: Stance = { lean: 0, head: 0, left: restArm(-1), right: restArm(1) };

/** Where an elbow naturally sits for a hand at this spot, seen face-on through a camera. */
export function elbowFor(hand: Point, side: -1 | 1): Point {
  const shoulderX = side * SHOULDER.x;
  if (hand.y < -8) return { x: side * Math.max(26, Math.abs(hand.x) + 10), y: (hand.y + SHOULDER.y) / 2 - 4 };
  if (Math.abs(hand.x) > 30) return { x: (shoulderX + hand.x) / 2, y: (SHOULDER.y + hand.y) / 2 + 8 };
  return { x: side * Math.max(14, Math.abs(hand.x) * 0.5 + 12), y: 58 };
}

function nearestFigure(figures: GuideFigure[], hand: GuideHand): number {
  let best = 0;
  figures.forEach((f, i) => {
    if (Math.abs(f.x - hand.x) <= Math.abs(figures[best].x - hand.x)) best = i;
  });
  return best;
}

/** Turns a guide (figure spots plus hand targets) into figures that move from resting into the pose. */
export function poseFigures(guide: PoseGuide): Figure[] {
  const targets = guide.figures.map(() => ({ left: null as Arm | null, right: null as Arm | null }));
  const toward = guide.figures.map(() => ({ left: 1 as -1 | 1, right: 1 as -1 | 1 }));
  const meanX = guide.hands.reduce((sum, h) => sum + h.x, 0) / Math.max(1, guide.hands.length);
  for (const hand of guide.hands) {
    const i = nearestFigure(guide.figures, hand);
    const f = guide.figures[i];
    const local = { x: (hand.x - f.x) / f.s, y: (hand.y - f.y) / f.s };
    const preferRight = local.x >= -3;
    const side: "left" | "right" = preferRight ? (targets[i].right ? "left" : "right") : targets[i].left ? "right" : "left";
    targets[i][side] = { elbow: elbowFor(local, side === "left" ? -1 : 1), hand: local };
    const lean = guide.hands.length > 1 && Math.abs(meanX - hand.x) > 1 ? meanX - hand.x : hand.x - f.x;
    toward[i][side] = lean < 0 ? -1 : 1;
  }
  return guide.figures.map((f, i) => ({
    x: f.x,
    y: f.y,
    s: f.s,
    rest: REST,
    gesture: guide.gesture ?? null,
    posed: { left: Boolean(targets[i].left), right: Boolean(targets[i].right) },
    toward: toward[i],
    target: {
      lean: f.tilt * 0.35,
      head: f.tilt * 0.65,
      left: targets[i].left ?? REST.left,
      right: targets[i].right ?? REST.right,
    },
  }));
}
