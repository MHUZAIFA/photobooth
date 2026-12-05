import type { Metadata } from "next";
import { MyGalleryStrips } from "@/components/MyGalleryStrips";

export const metadata: Metadata = {
  title: "My gallery strips",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function MyGalleryPage() {
  return (
    <div className="page section">
      <header className="section-head">
        <span className="eyebrow">Your consent, your call</span>
        <h1>My gallery strips</h1>
        <p className="muted">
          Strips you offered to the gallery from this device. Taking one down deletes it from the gallery and from our
          storage straight away.
        </p>
      </header>
      <MyGalleryStrips />
    </div>
  );
}
