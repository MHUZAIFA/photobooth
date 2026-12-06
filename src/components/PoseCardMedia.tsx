"use client";

import { useState } from "react";
import { POSE_PHOTOS } from "@/content/posePhotos";
import { PoseFigure } from "./PoseFigure";

/**
 * A real photo of the pose. Hovering (or pressing "How to") swaps in the moving figure,
 * which starts from the beginning each time it appears.
 */
export function PoseCardMedia({ poseId, title }: { poseId: string; title: string }) {
  const photo = POSE_PHOTOS[poseId];
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const showing = hover || pinned;

  if (!photo) {
    return (
      <div className="pose-card-figure">
        <PoseFigure poseId={poseId} variant="card" />
      </div>
    );
  }

  return (
    <div
      className={`pose-card-figure pose-card-media${showing ? " is-showing" : ""}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHover(false)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static files in /public, already sized */}
      <img src={`/photos/poses/${poseId}.jpg`} alt={photo.alt} width={720} height={540} loading="lazy" decoding="async" />
      {showing && (
        <div className="pose-card-how">
          <PoseFigure poseId={poseId} variant="card" label={`How to do ${title}`} />
        </div>
      )}
      <button type="button" className="pose-card-toggle" aria-pressed={pinned} onClick={() => setPinned((p) => !p)}>
        {pinned ? "Photo" : "How to"}
      </button>
    </div>
  );
}
