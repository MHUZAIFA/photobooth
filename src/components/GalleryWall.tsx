"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { GalleryCard } from "@/lib/api-types";

interface Page {
  items: GalleryCard[];
  total: number;
  offset: number;
  pageSize: number;
}

export function GalleryWall() {
  const [items, setItems] = useState<GalleryCard[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async (offset: number) => {
    try {
      const res = await fetch(`/api/gallery?offset=${offset}`);
      if (!res.ok) throw new Error();
      const page = (await res.json()) as Page;
      setItems((prev) => (offset === 0 ? page.items : [...prev, ...page.items]));
      setTotal(page.total);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    // Loading the wall after mount keeps the page itself static and fast.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(0);
  }, [load]);

  if (state === "loading") return <p className="status" role="status">Pinning up the strips…</p>;
  if (state === "error") return <p role="alert">The gallery couldn&apos;t load. Please refresh.</p>;
  if (items.length === 0)
    return (
      <div className="empty card">
        <h2>The wall is still empty</h2>
        <p>Be the first: make a strip, and on the Finish step choose &ldquo;Offer to the gallery&rdquo;.</p>
        <Link className="btn btn-primary" href="/booth">
          Make a strip
        </Link>
      </div>
    );

  return (
    <>
      <div className="gallery-grid">
        {items.map((it) => (
          <figure key={it.id} className="gallery-item">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by our API, already sized */}
            <img src={`/api/gallery/${it.id}/image`} alt={it.caption ? `Photo strip: ${it.caption}` : "Photo strip shared by visitors"} loading="lazy" />
            <figcaption>{it.caption || " "}</figcaption>
          </figure>
        ))}
      </div>
      {items.length < total && (
        <p style={{ textAlign: "center" }}>
          <button type="button" className="btn" onClick={() => load(items.length)}>
            Show more
          </button>
        </p>
      )}
    </>
  );
}
