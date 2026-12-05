import type { Metadata } from "next";
import { AdminQueue } from "@/components/AdminQueue";

export const metadata: Metadata = {
  title: "Moderation",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className="page section">
      <h1>Gallery moderation</h1>
      <p className="muted">
        Only strips that everyone pictured agreed to share arrive here. Approve to publish, or reject to delete it
        permanently. Unreviewed submissions delete themselves after 30 days.
      </p>
      <AdminQueue />
    </div>
  );
}
