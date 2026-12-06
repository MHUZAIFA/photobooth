"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SAMPLE_STRIPS, samplePhotoUrl, type SampleStrip } from "@/content/sampleStrips";
import type { GalleryCard } from "@/lib/api-types";
import { galleryApi } from "@/lib/client/api";
import { getLayout } from "@/lib/layouts";
import { normalizeSettings } from "@/lib/settings";
import { useToast } from "./Providers";
import { StripViewer } from "./StripViewer";

const SAMPLE_PPI = 180;

interface Shown {
  src: string;
  alt: string;
  caption: string;
}

async function renderSample(sample: SampleStrip): Promise<string> {
  const { canvasToBlob, renderStripCanvas } = await import("./booth/exportStrip");
  const layout = getLayout(sample.layoutId);
  const canvas = await renderStripCanvas(
    {
      layoutId: layout.id,
      settings: normalizeSettings({ frameId: sample.frameId, filter: sample.filter, caption: sample.caption }, layout),
      slots: layout.cells.map((_, i) => {
        const p = sample.photos[i];
        return p ? { url: samplePhotoUrl(p), crop: { x: p.focus?.x ?? 0.5, y: p.focus?.y ?? 0.5, zoom: 1 } } : null;
      }),
    },
    { ppi: SAMPLE_PPI, watermark: false, date: new Date(`${sample.date}T12:00:00`) },
  );
  return URL.createObjectURL(await canvasToBlob(canvas, "image/jpeg", 0.88));
}

/** Draws the sample with the booth's own renderer once it scrolls near the screen. */
function useSampleImage(sample: SampleStrip) {
  const ref = useRef<HTMLButtonElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let url: string | null = null;
    let cancelled = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        renderSample(sample)
          .then((u) => {
            url = u;
            if (!cancelled) setSrc(u);
          })
          .catch(() => undefined);
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [sample]);
  return { ref, src };
}

function Tile({ src, alt, caption, aspect, onOpen, buttonRef, note }: { src: string | null; alt: string; caption: string; aspect?: string; onOpen: () => void; buttonRef?: React.Ref<HTMLButtonElement>; note?: string }) {
  return (
    <li className="gallery-item">
      <figure>
        <button ref={buttonRef} type="button" className="gallery-open" onClick={onOpen} disabled={!src} aria-label={`View full screen: ${alt}`} style={{ aspectRatio: src ? undefined : aspect }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered locally or served by our API */}
          {src && <img src={src} alt={alt} loading="lazy" decoding="async" />}
        </button>
        <figcaption>
          {caption || " "}
          {note && <small>{note}</small>}
        </figcaption>
      </figure>
    </li>
  );
}

function SampleTile({ sample, onOpen }: { sample: SampleStrip; onOpen: (shown: Shown) => void }) {
  const { ref, src } = useSampleImage(sample);
  const layout = getLayout(sample.layoutId);
  return (
    <Tile
      buttonRef={ref}
      src={src}
      alt={`Sample strip: ${sample.alt}`}
      caption={sample.caption}
      note="Sample · photos from Pexels"
      aspect={`${layout.widthIn} / ${layout.heightIn}`}
      onOpen={() => src && onOpen({ src, alt: sample.alt, caption: sample.caption })}
    />
  );
}

export function GalleryWall() {
  const toast = useToast();
  const [items, setItems] = useState<GalleryCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [shown, setShown] = useState<Shown | null>(null);

  const load = useCallback(
    async (offset: number) => {
      setLoading(true);
      try {
        const page = await galleryApi.list(offset);
        setItems((prev) => (offset === 0 ? page.items : [...prev, ...page.items]));
        setTotal(page.total);
      } catch {
        toast("Shared strips couldn't load. Please refresh.", "error");
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    // Loading the wall after mount keeps the page itself static and fast.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(0);
  }, [load]);

  return (
    <>
      <ul className="gallery-grid" aria-busy={loading}>
        {SAMPLE_STRIPS.map((s) => (
          <SampleTile key={s.id} sample={s} onOpen={setShown} />
        ))}
        {items.map((it) => {
          const src = `/api/gallery/${it.id}/image`;
          const alt = it.caption ? `Photo strip: ${it.caption}` : "Photo strip shared by visitors";
          return <Tile key={it.id} src={src} alt={alt} caption={it.caption} onOpen={() => setShown({ src, alt, caption: it.caption })} />;
        })}
      </ul>
      {items.length < total && (
        <p className="center">
          <button type="button" className="btn" onClick={() => load(items.length)} disabled={loading}>
            {loading ? "Loading…" : "Show more"}
          </button>
        </p>
      )}
      <StripViewer open={shown !== null} onClose={() => setShown(null)} src={shown?.src ?? null} alt={shown?.alt ?? ""} caption={shown?.caption} />
    </>
  );
}
