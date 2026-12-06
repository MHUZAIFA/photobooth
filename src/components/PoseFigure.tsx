"use client";

import { useId } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { getPoseGuide, HIP_PIVOT, NECK_PIVOT, poseFigures, SHOULDER, type Arm, type Figure, type Stance } from "@/lib/poseGuides";

const DURATION = "3.6s";
const KEY_TIMES = "0;0.18;0.5;0.86;1";
const KEY_SPLINES = "0 0 1 1;0.4 0 0.2 1;0 0 1 1;0.4 0 0.2 1";

const TORSO =
  "M -25 100 L -24 34 C -24 26 -20 21.5 -12.5 20 C -7.5 19 -5.6 16.5 -5 12 L 5 12 C 5.6 16.5 7.5 19 12.5 20 C 20 21.5 24 26 24 34 L 25 100 Z";
const HEAD =
  "M 0 -12.5 C 7.5 -12.5 10 -7 10 -1 C 10 5 6.5 11 0 11.5 C -6.5 11 -10 5 -10 -1 C -10 -7 -7.5 -12.5 0 -12.5 Z";
const HAND_R = 5;
const ARM_W = 8.5;

type Paint = "mask" | "outline" | "solid";
const OUTLINE_EXTRA = 3;

const armPath = (side: -1 | 1, a: Arm) => `M ${side * SHOULDER.x} ${SHOULDER.y} L ${a.elbow.x} ${a.elbow.y} L ${a.hand.x} ${a.hand.y}`;
const frames = <T,>(rest: T, target: T, fmt: (v: T) => string | number) => [rest, rest, target, target, rest].map(fmt).join(";");

function Anim({ attr, values, type }: { attr: string; values: string; type?: "rotate" }) {
  const common = { dur: DURATION, repeatCount: "indefinite", calcMode: "spline", keyTimes: KEY_TIMES, keySplines: KEY_SPLINES } as const;
  return type ? <animateTransform attributeName={attr} type={type} values={values} {...common} /> : <animate attributeName={attr} values={values} {...common} />;
}

function Body({ figure, paint, animate }: { figure: Figure; paint: Paint; animate: boolean }) {
  const { rest, target } = figure;
  const stroke = paint === "mask" ? "black" : paint === "outline" ? "white" : "currentColor";
  const extra = paint === "outline" ? OUTLINE_EXTRA : 0;
  const rotate = (pivot: { x: number; y: number }, pick: (s: Stance) => number) =>
    animate ? undefined : `rotate(${pick(target)} ${pivot.x} ${pivot.y})`;
  const shape = { fill: stroke, stroke, strokeWidth: extra, strokeLinejoin: "round" as const };
  const arm = (side: -1 | 1, pick: (s: Stance) => Arm) => (
    <>
      <path d={armPath(side, pick(target))} fill="none" stroke={stroke} strokeWidth={ARM_W + extra} strokeLinecap="round" strokeLinejoin="round">
        {animate && <Anim attr="d" values={frames(pick(rest), pick(target), (a) => armPath(side, a))} />}
      </path>
      <circle cx={pick(target).hand.x} cy={pick(target).hand.y} r={HAND_R + extra / 2} fill={stroke}>
        {animate && <Anim attr="cx" values={frames(pick(rest), pick(target), (a) => a.hand.x)} />}
        {animate && <Anim attr="cy" values={frames(pick(rest), pick(target), (a) => a.hand.y)} />}
      </circle>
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
