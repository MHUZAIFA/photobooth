import type { Metadata } from "next";
import Link from "next/link";
import { Album } from "@/components/Album";

export const metadata: Metadata = { title: "My album", robots: { index: false, follow: false } };

export default function AlbumPage() {
  return (
    <div className="page section">
      <header className="page-head">
        <div>
          <h1>My album</h1>
          <p>Every strip you saved, kept until you delete it.</p>
        </div>
        <Link className="btn btn-primary btn-small" href="/booth">
          Make a strip
        </Link>
      </header>
      <Album />
    </div>
  );
}
