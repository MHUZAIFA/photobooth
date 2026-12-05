import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "You're offline", robots: { index: false } };

export default function OfflinePage() {
  return (
    <div className="page section" style={{ maxWidth: 620 }}>
      <h1>You&apos;re offline</h1>
      <p>
        No connection right now. The booth still works in Together mode: photos are made on your device anyway.
        Shared booths, the gallery and Pro need a connection.
      </p>
      <Link className="btn btn-primary" href="/booth">
        Open the booth
      </Link>
    </div>
  );
}
