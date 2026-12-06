"use client";

import { useId } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { getPoseGuide, HIP_PIVOT, NECK_PIVOT, poseFigures, SHOULDER, type Arm, type Figure, type Gesture, type Stance } from "@/lib/poseGuides";

const DURATION = "3.6s";
const KEY_TIMES = "0;0.18;0.5;0.86;1";
const KEY_SPLINES = "0 0 1 1;0.4 0 0.2 1;0 0 1 1;0.4 0 0.2 1";

const TORSO = "M -25 100 L -24 34 C -24 26 -20 21.5 -12.5 20 C -7.5 19 -5.6 16.5 -5 12 L 5 12 C 5.6 16.5 7.5 19 12.5 20 C 20 21.5 24 26 24 34 L 25 100 Z";
const HEAD = "M 0 -12.5 C 7.5 -12.5 10 -7 10 -1 C 10 5 6.5 11 0 11.5 C -6.5 11 -10 5 -10 -1 C -10 -7 -7.5 -12.5 0 -12.5 Z";
const HAND_R = 5;
const ARM_W = 8.5;
const FINGER_W = 3;

type Paint = "mask" | "outline" | "solid";
const OUTLINE_EXTRA = 3;

const armPath = (side: -1 | 1, a: Arm) => `M ${side * SHOULDER.x} ${SHOULDER.y} L ${a.elbow.x} ${a.elbow.y} L ${a.hand.x} ${a.hand.y}`;
const frames = <T,>(rest: T, target: T, fmt: (v: T) => string | number) => [rest, rest, target, target, rest].map(fmt).join(";");

/** A point `len` along a direction `deg` degrees from straight out of the wrist. */
const at = (deg: number, len: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(Math.sin(a) * len).toFixed(2)} ${(Math.cos(a) * len).toFixed(2)}`;
};
const finger = (deg: number, len: number, from = 3) => `M ${at(deg, from)} L ${at(deg, len)}`;

/**
 * Hand shapes, drawn with the wrist at 0,0 and the fingers pointing along +y (away from the elbow).
 * Strokes are fingers; fills are the little heart and the cup.
 */
/** `curl` shapes bend toward the other hands; `aim` shapes point at them instead of along the arm. */
const GESTURES: Record<Gesture, { strokes: string[]; fills?: string[]; curl?: boolean; aim?: boolean }> = {
  open: { strokes: [finger(-72, 7.5), finger(-32, 11), finger(-11, 12), finger(10, 11.5), finger(30, 10)] },
  peace: { strokes: [finger(-13, 12.5), finger(13, 12.5)] },
  point: { strokes: [finger(0, 14), finger(-70, 6.5)], aim: true },
  fist: { strokes: [] },
  phone: { strokes: [finger(-78, 9.5), finger(78, 9.5)] },
  "mini-heart": {
    strokes: [finger(-16, 8), finger(16, 8)],
    fills: ["M 0 7 C -8 13 -7 21 0 17.5 C 7 21 8 13 0 7 Z"],
  },
  "half-heart": { strokes: ["M -1 3 C -1 9 4 13.5 8.5 11", "M 1.5 3 C 2.5 7 6 9.5 9 8"], curl: true },
  cup: { strokes: [], fills: ["M -4.5 3.5 L 4.5 3.5 L 3.6 15 Q 0 16.2 -3.6 15 Z"] },
};

/** Turns the hand so its fingers point the way the forearm does. */
const handAngle = (a: Arm) => (Math.atan2(-(a.hand.x - a.elbow.x), a.hand.y - a.elbow.y) * 180) / Math.PI;

function Anim({ attr, values, type }: { attr: string; values: string; type?: "rotate" | "translate" }) {
  const common = { dur: DURATION, repeatCount: "indefinite", calcMode: "spline", keyTimes: KEY_TIMES, keySplines: KEY_SPLINES } as const;
  return type ? (
    <animateTransform attributeName={attr} type={type} values={values} {...common} />
  ) : (
    <animate attributeName={attr} values={values} {...common} />
  );
}

function Body({ figure, paint, animate }: { figure: Figure; paint: Paint; animate: boolean }) {
  const { rest, target } = figure;
  const stroke = paint === "mask" ? "black" : paint === "outline" ? "white" : "currentColor";
  const extra = paint === "outline" ? OUTLINE_EXTRA : 0;
  const rotate = (pivot: { x: number; y: number }, pick: (s: Stance) => number) => (animate ? undefined : `rotate(${pick(target)} ${pivot.x} ${pivot.y})`);
  const shape = { fill: stroke, stroke, strokeWidth: extra, strokeLinejoin: "round" as const };
  const arm = (side: -1 | 1, pick: (s: Stance) => Arm) => (
    <>
      <path d={armPath(side, pick(target))} fill="none" stroke={stroke} strokeWidth={ARM_W + extra} strokeLinecap="round" strokeLinejoin="round">
        {animate && <Anim attr="d" values={frames(pick(rest), pick(target), (a) => armPath(side, a))} />}
      </path>
      <Hand
        rest={pick(rest)}
        target={pick(target)}
        gesture={figure.gesture && figure.posed[side === -1 ? "left" : "right"] ? figure.gesture : null}
        toward={figure.toward[side === -1 ? "left" : "right"]}
        color={stroke}
        extra={extra}
        animate={animate}
      />
    </>
  );
  return (
    <g transform={`translate(${figure.x} ${figure.y}) scale(${figure.s})`}>
      <g transform={rotate(HIP_PIVOT, (s) => s.lean)}>
        {animate && <Anim attr="transform" type="rotate" values={frames(rest, target, (s) => `${s.lean} ${HIP_PIVOT.x} ${HIP_PIVOT.y}`)} />}
        <path d={TORSO} {...shape} />
        <g transform={rotate(NECK_PIVOT, (s) => s.head)}>
          {animate && <Anim attr="transform" type="rotate" values={frames(rest, target, (s) => `${s.head} ${NECK_PIVOT.x} ${NECK_PIVOT.y}`)} />}
          <path d={HEAD} {...shape} />
        </g>
        {arm(-1, (s) => s.left)}
        {arm(1, (s) => s.right)}
      </g>
    </g>
  );
}

function Hand({
  rest,
  target,
  gesture,
  toward,
  color,
  extra,
  animate,
}: {
  rest: Arm;
  target: Arm;
  gesture: Gesture | null;
  toward: -1 | 1;
  color: string;
  extra: number;
  animate: boolean;
}) {
  const shape = gesture ? GESTURES[gesture] : null;
  // Pointing fingers aim across at the others, a little upward; everything else follows the forearm.
  const angle = shape?.aim ? (Math.atan2(-toward, -0.35) * 180) / Math.PI : handAngle(target);
  // Local +x lands on screen at (cos, sin) of the angle; flip curls so they bend toward the other hands.
  const flip = shape?.curl && Math.sign(Math.cos((angle * Math.PI) / 180)) !== toward ? "scale(-1 1)" : undefined;
  return (
    <g transform={`translate(${target.hand.x} ${target.hand.y})`}>
      {animate && <Anim attr="transform" type="translate" values={frames(rest, target, (a) => `${a.hand.x} ${a.hand.y}`)} />}
      <circle r={HAND_R + extra / 2} fill={color} />
      {shape && (
        <g transform={`rotate(${angle.toFixed(1)})`} opacity={1}>
          {animate && <Anim attr="opacity" values="0;0;1;1;0" />}
          <g transform={flip}>
            {shape.strokes.map((d, i) => (
              <path key={i} d={d} fill="none" stroke={color} strokeWidth={FINGER_W + extra} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {shape.fills?.map((d, i) => (
              <path key={`f${i}`} d={d} fill={color} stroke={color} strokeWidth={extra} strokeLinejoin="round" />
            ))}
          </g>
        </g>
      )}
    </g>
  );
}

export type PoseFigureVariant = "camera" | "card" | "thumb";

interface Props {
  poseId: string;
  variant: PoseFigureVariant;
  /** Accessible description; omit when the figure is decorative next to a text label. */
  label?: string;
}

/**
 * A human cut-out that moves from standing still into the pose, on a loop, like a little GIF.
 * In the camera it dims everything outside the silhouette so people can line themselves up.
 */
export function PoseFigure({ poseId, variant, label }: Props) {
  const maskId = `pose${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const reduced = usePrefersReducedMotion();
  const guide = getPoseGuide(poseId);
  if (!guide) return null;
  const figures = poseFigures(guide);
  const animate = !reduced && variant !== "thumb";
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  const layer = (paint: Paint) => figures.map((f, i) => <Body key={i} figure={f} paint={paint} animate={animate} />);

  if (variant === "card") {
    return (
      <svg className="pose-figure card" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" {...a11y}>
        {layer("solid")}
      </svg>
    );
  }

  return (
    <svg className={`pose-figure ${variant}`} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" {...a11y}>
      <defs>
        <mask id={maskId}>
          <rect width="100" height="100" fill="white" />
          {layer("mask")}
        </mask>
      </defs>
      <rect width="100" height="100" className="pose-figure-dim" mask={`url(#${maskId})`} />
      <g className="pose-figure-edge" mask={`url(#${maskId})`}>
        {layer("outline")}
      </g>
    </svg>
  );
}
