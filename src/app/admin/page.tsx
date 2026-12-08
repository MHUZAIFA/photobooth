import type { Metadata } from "next";
import { AdminQueue } from "@/components/AdminQueue";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className="page section admin-page">
      <h1>Admin</h1>
      <AdminQueue />
    </div>
  );
}
