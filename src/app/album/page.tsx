import type { Metadata } from "next";
import { Album } from "@/components/Album";

export const metadata: Metadata = { title: "My album", robots: { index: false, follow: false } };

export default function AlbumPage() {
  return (
    <div className="page section">
      <header className="section-head">
        <p className="eyebrow">Signed in</p>
        <h1>My album</h1>
        <p>Every strip you saved. They stay until you delete them, and deleting is permanent.</p>
      </header>
      <Album />
    </div>
  );
}
