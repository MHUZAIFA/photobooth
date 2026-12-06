import type { Metadata } from "next";
import Link from "next/link";
import { GalleryWall } from "@/components/GalleryWall";
import { WebStrips } from "@/components/WebStrips";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photo strips that people chose to share. Every one is opt-in and can be taken down by the people in it.",
};

export default function GalleryPage() {
  return (
    <div className="page section">
      <header className="section-head">
        <span className="eyebrow">The fridge door</span>
        <h1>Strips people chose to share</h1>
        <p className="muted">
          Everything here was shared on purpose. Everyone in each strip agreed, a person checked it, and the people in
          it can take it down whenever they like. Is this you and you want it gone? Use your private link in{" "}
          <Link href="/gallery/mine">My gallery strips</Link>, or see the <Link href="/privacy#gallery">privacy page</Link>.
        </p>
      </header>
      <GalleryWall />
      <WebStrips />
    </div>
  );
}
