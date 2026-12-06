"use client";

import { useCallback, useEffect, useState } from "react";
import { SAMPLE_STRIPS, type SampleStrip } from "@/content/sampleStrips";
import type { GalleryCard } from "@/lib/api-types";
import { galleryApi } from "@/lib/client/api";
import { getLayout } from "@/lib/layouts";
import { useToast } from "./Providers";
import { useSampleImage } from "./sampleRender";
import { StripViewer } from "./StripViewer";

interface Shown {
  src: string;
  alt: string;
  caption: string;
}

function Tile({
  src,
  alt,
  caption,
  aspect,
  onOpen,
  buttonRef,
}: {
  src: string | null;
  alt: string;
  caption: string;
  aspect?: string;
  onOpen: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <li className="gallery-item">
      <figure>
        <button
          ref={buttonRef}
          type="button"
          className="gallery-open"
          onClick={onOpen}
          disabled={!src}
          aria-label={`View full screen: ${alt}`}
          style={{ aspectRatio: src ? undefined : aspect }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered locally or served by our API */}
          {src && <img src={src} alt={alt} loading="lazy" decoding="async" />}
        </button>
        <figcaption>{caption || " "}</figcaption>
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
