"use client";

import { useEffect, useRef } from "react";
import type { StripSettings } from "@/lib/api-types";
import { FILTERS } from "@/lib/filters";
import { FRAMES, getFrame, type FrameTheme } from "@/lib/frames";
import { renderStrip } from "@/lib/render";
import { isNewFrame } from "@/lib/drops";
import { LAYOUTS } from "@/lib/layouts";

/** This month's drop first, so new frames are the first thing people see. */
const FRAMES_NEW_FIRST = [...FRAMES].sort((a, b) => Number(isNewFrame(b)) - Number(isNewFrame(a)));

/** Tiny live render of a frame so the swatch shows the real pattern. */
export function FrameSwatch({ frame }: { frame: FrameTheme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const layout = LAYOUTS[0];
    const ppi = 64;
    canvas.width = Math.round(layout.widthIn * ppi);
    canvas.height = Math.round(layout.heightIn * ppi * 0.7);
    renderStrip(ctx, {
      // Smaller windows with wide borders, so the frame's own paper and pattern are what you see.
      layout: {
        ...layout,
        heightIn: layout.heightIn * 0.7,
        marginIn: 0.26,
        footerIn: 0.35,
        cells: [0, 1, 2].map((i) => ({ x: 0.1, w: 0.8, y: 0.04 + i * 0.33, h: 0.25 })),
      },
      frame,
      filter: "none",
      caption: "",
      dateText: null,
      photos: [null, null, null],
      pixelsPerInch: ppi,
      fonts: { display: "serif", hand: "cursive", mono: "monospace", body: "sans-serif", marker: "cursive", script: "cursive" },
    });
  }, [frame]);
  return (
    <span className="frame-swatch" aria-hidden="true">
      <canvas ref={ref} />
    </span>
  );
}

interface Props {
  settings: StripSettings;
  onChange: (patch: Partial<StripSettings>) => void;
  isPro: boolean;
  readOnly?: boolean;
}

export function FramePanel({ settings, onChange, isPro, readOnly }: Props) {
  return (
    <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0 }}>
      {readOnly && (
        <p className="note">
          <span>The person who started this booth picks the frame. You&apos;ll see their changes here.</span>
        </p>
      )}
      <h3 id="frame-label">Frame</h3>
      <div className="option-grid" role="radiogroup" aria-labelledby="frame-label">
        {FRAMES_NEW_FIRST.map((f) => (
          <label key={f.id} className="option">
            <input
              type="radio"
              name="frame"
              value={f.id}
              checked={settings.frameId === f.id}
              onChange={() => onChange({ frameId: f.id, filter: getFrame(f.id).suggestedFilter })}
            />
            {isNewFrame(f) && <span className="badge badge-new">New</span>}
            {f.pro && !isPro && <span className="badge badge-pro">Pro</span>}
            <FrameSwatch frame={f} />
            <span>
              {f.name}
              <br />
              <small>{f.mood}</small>
            </span>
          </label>
        ))}
      </div>

      <hr className="divider" />

      <h3 id="filter-label">Photo look</h3>
      <div className="chips" role="radiogroup" aria-labelledby="filter-label">
        {FILTERS.map((f) => (
          <label key={f.id} className="chip">
            <input type="radio" name="filter" value={f.id} checked={settings.filter === f.id} onChange={() => onChange({ filter: f.id })} />
            <span>
              {f.name}
              {f.pro && !isPro && <em className="chip-pro">Pro</em>}
            </span>
          </label>
        ))}
      </div>
      <p className="status" style={{ marginTop: "1rem" }}>
        Caption, date and words on your photos live in the <strong>Text</strong> step.
      </p>
    </fieldset>
  );
}
