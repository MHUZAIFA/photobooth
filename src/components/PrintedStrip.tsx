"use client";

import { useEffect, useState } from "react";
import { photos, type PhotoName } from "@/content/photos";

/** Two strips, printed side by side: one person's photos, then the other's. */
const STRIPS: { frames: PhotoName[]; caption: string }[] = [
  { frames: ["hero", "party", "together", "apart"], caption: "you" },
  { frames: ["together", "apart", "hero", "party"], caption: "them" },
];

/** Timeline, in milliseconds after the page loads. */
const PRINT_AT = [400, 900];
const DEVELOP_START = 2200;
const DEVELOP_STEP = 380;

/**
 * Two black-and-white strips slide out of a slot, the second just after the
 * first, and their frames develop one by one. Plays once.
 */
export function PrintedStrip() {
  const [printed, setPrinted] = useState(0);
  const [developed, setDeveloped] = useState(0);

  useEffect(() => {
    // With reduced motion, the stylesheet simply shows the finished strips.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers = [
      ...PRINT_AT.map((t, i) => setTimeout(() => setPrinted(i + 1), t)),
      ...[1, 2, 3, 4].map((n) => setTimeout(() => setDeveloped(n), DEVELOP_START + (n - 1) * DEVELOP_STEP)),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="strip-printer" aria-hidden="true">
      <span className="printer-slot" />
      <div className="printer-window">
        {STRIPS.map((strip, s) => (
          <div key={strip.caption} className={`print-strip s${s}${printed > s ? " out" : ""}`}>
            {strip.frames.map((name, i) => (
              <div key={`${name}-${i}`} className={`print-frame${i < developed ? " dev" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- decorative crop of a site photo */}
                <img src={`/photos/${photos[name].file}`} alt="" decoding="async" style={{ objectPosition: s ? "70% 40%" : "35% 40%" }} />
                <span className="print-flash" />
              </div>
            ))}
            <div className="print-caption">{strip.caption}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
