import type { Metadata } from "next";
import Link from "next/link";
import { GalleryWall } from "@/components/GalleryWall";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photo strips made in the booth: a few samples, then strips people chose to share. Every shared one is opt-in and can be taken down by the people in it.",
};

export default function GalleryPage() {
  return (
    <div className="page section">
      <header className="section-head">
        <span className="eyebrow">The fridge door</span>
        <h1>Strips people chose to share</h1>
        <p className="muted">
          The first few are samples we made with the booth&apos;s own layouts and frames, using free photos from Pexels.
          Everything after them was shared on purpose: everyone in each strip agreed, a person checked it, and the people
          in it can take it down whenever they like. Is this you and you want it gone? Use your private link in{" "}
          <Link href="/gallery/mine">My gallery strips</Link>, or see the <Link href="/privacy#gallery">privacy page</Link>.
        </p>
      </header>
      <GalleryWall />
    </div>
  );
}
