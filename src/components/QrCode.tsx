"use client";

import { useMemo } from "react";
import { qrMatrix } from "@/lib/qr";

/**
 * A QR code drawn as SVG squares on the device: no image service, so the link
 * inside it never leaves the browser.
 */
export function QrCode({ value, size = 168, label }: { value: string; size?: number; label: string }) {
  const { n, cells } = useMemo(() => {
    const m = qrMatrix(value);
    const on: [number, number][] = [];
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) on.push([x, y]);
    return { n: m.size, cells: on };
  }, [value]);
  const quiet = 2;
  return (
    <svg
      className="qr"
      width={size}
      height={size}
      viewBox={`${-quiet} ${-quiet} ${n + quiet * 2} ${n + quiet * 2}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect x={-quiet} y={-quiet} width={n + quiet * 2} height={n + quiet * 2} fill="#fff" />
      <path fill="#000" d={cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("")} />
    </svg>
  );
}
