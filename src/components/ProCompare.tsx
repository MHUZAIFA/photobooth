"use client";

import { SAMPLE_STRIPS } from "@/content/sampleStrips";
import { getFrame } from "@/lib/frames";
import { FILTERS } from "@/lib/filters";
import { useSampleImage, type SampleLook } from "./sampleRender";

const SAMPLE = SAMPLE_STRIPS[0];
const FREE: SampleLook = { watermark: true };
const PRO: SampleLook = { frameId: "love-letter", filter: "film35", watermark: false };

function Strip({ look, label, note }: { look: SampleLook; label: string; note: string }) {
  const { ref, src } = useSampleImage<HTMLDivElement>(SAMPLE, look);
  return (
    <figure className="compare-strip">
      <div ref={ref} className="compare-strip-img">
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser by the booth's renderer */}
        {src ? <img src={src} alt={`${label} strip: ${SAMPLE.alt}`} /> : <span className="compare-strip-wait" aria-hidden="true" />}
      </div>
      <figcaption>
        <strong>{label}</strong>
        <span>{note}</span>
      </figcaption>
    </figure>
  );
}

/** The same four photos, as a free strip and as a Pro strip. */
export function ProCompare() {
  const proFilter = FILTERS.find((f) => f.id === PRO.filter)?.name ?? "";
  return (
    <div className="pro-compare">
      <Strip look={FREE} label="Free" note="With the “made with” line" />
      <Strip look={PRO} label="Pro" note={`${getFrame(PRO.frameId!).name} frame · ${proFilter} · no line`} />
    </div>
  );
}
