import type { Metadata } from "next";
import { YourData } from "@/components/YourData";

export const metadata: Metadata = { title: "Your data", robots: { index: false, follow: false } };

export default function MyDataPage() {
  return (
    <div className="page section">
      <header className="page-head">
        <h1>Your data</h1>
        <p>What we keep for your account, and how to delete it.</p>
      </header>
      <YourData />
    </div>
  );
}
