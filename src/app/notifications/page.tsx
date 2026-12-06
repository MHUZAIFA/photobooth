import type { Metadata } from "next";
import { NotificationList } from "@/components/NotificationList";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };

export default function NotificationsPage() {
  return (
    <div className="page section">
      <header className="page-head">
        <h1>Notifications</h1>
        <p>News from the booths you share.</p>
      </header>
      <NotificationList />
    </div>
  );
}
