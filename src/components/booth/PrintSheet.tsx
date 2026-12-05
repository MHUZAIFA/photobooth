"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { isStrip, type LayoutDef } from "@/lib/layouts";

export type Paper = "photo-4x6" | "strip-2x6" | "letter" | "a4";

export function papersFor(layout: LayoutDef): { id: Paper; label: string; hint: string }[] {
  const exact = `${layout.widthIn}×${layout.heightIn}`;
  return [
    isStrip(layout)
      ? { id: "photo-4x6", label: "4×6 photo paper", hint: "Two strips side by side; cut down the dashed line." }
      : { id: "photo-4x6", label: `${exact} photo paper`, hint: "Borderless print at exact size." },
    ...(isStrip(layout) ? [{ id: "strip-2x6" as const, label: "2×6 strip paper", hint: "For printers that take booth strips." }] : []),
    { id: "letter", label: "US Letter", hint: "True size, centred. Cut along the edge." },
    { id: "a4", label: "A4", hint: "True size, centred. Cut along the edge." },
  ];
}

interface Job {
  url: string;
  layout: LayoutDef;
  paper: Paper;
}

/**
 * Renders the strip at real-world inches into a print-only container, sets the
 * page size, and opens the print dialog once the image has loaded.
 */
export function PrintSheet({ job, onDone }: { job: Job | null; onDone: () => void }) {
  const loaded = useRef(0);
  useEffect(() => {
    loaded.current = 0;
    if (!job) return;
    const after = () => onDone();
    window.addEventListener("afterprint", after);
    return () => window.removeEventListener("afterprint", after);
  }, [job, onDone]);

  if (!job) return null;
  const { layout, paper, url } = job;
  const twoUp = paper === "photo-4x6" && isStrip(layout);
  const pageSize =
    paper === "letter"
      ? "letter"
      : paper === "a4"
        ? "A4"
        : paper === "strip-2x6"
          ? "2in 6in"
          : twoUp
            ? "4in 6in"
            : `${layout.widthIn}in ${layout.heightIn}in`;
  const size = { width: `${layout.widthIn}in`, height: `${layout.heightIn}in` };

  const total = twoUp ? 2 : 1;
  const onLoad = () => {
    loaded.current += 1;
    if (loaded.current === total) setTimeout(() => window.print(), 50);
  };

  return createPortal(
    <div className="print-root" aria-hidden="true">
      <style>{`@page { size: ${pageSize}; margin: 0; } @media print { html, body { width: ${paper === "letter" || paper === "a4" ? "auto" : pageSize.split(" ")[0]}; } }`}</style>
      {/* eslint-disable-next-line @next/next/no-img-element -- print needs a plain image at physical size */}
      <img src={url} alt="" style={size} onLoad={onLoad} />
      {twoUp && (
        <>
          <span className="cut" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" style={size} onLoad={onLoad} />
        </>
      )}
    </div>,
    document.body,
  );
}
