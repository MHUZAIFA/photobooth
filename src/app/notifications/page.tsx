import type { Metadata } from "next";
import { NotificationList } from "@/components/NotificationList";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };

export default function NotificationsPage() {
  return (
    <div className="page section" style={{ maxWidth: 680 }}>
      <header className="section-head">
        <h1>Notifications</h1>
      </header>
      <NotificationList />
    </div>
  );
}
