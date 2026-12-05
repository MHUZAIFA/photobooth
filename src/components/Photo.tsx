"use client";

import { useEffect, useRef, useState } from "react";
import { photos, type PhotoName } from "@/content/photos";

/**
 * A real photo from /public/photos. If the file hasn't been added yet, shows a
 * quiet placeholder with the same shape so the layout doesn't jump.
 */
export function Photo({ name, ratio = "4 / 3", className, priority }: { name: PhotoName; ratio?: string; className?: string; priority?: boolean }) {
  const p = photos[name];
  const [missing, setMissing] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // The image may fail before React is listening, so check once after mounting too.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setMissing(true);
  }, []);

  if (missing) {
    return (
      <div className={`photo photo-missing ${className ?? ""}`} style={{ aspectRatio: ratio }} role="img" aria-label={p.alt}>
        <span>Photo: {p.alt.toLowerCase()}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static files in /public; sizes set by CSS
    <img
      ref={ref}
      className={`photo ${className ?? ""}`}
      src={`/photos/${p.file}`}
      alt={p.alt}
      style={{ aspectRatio: ratio }}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setMissing(true)}
    />
  );
}
