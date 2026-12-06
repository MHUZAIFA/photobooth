import type { Metadata } from "next";
import Link from "next/link";
import { Celebrate } from "@/components/Celebrate";
import { MyCode } from "@/components/ProPanel";

export const metadata: Metadata = {
  title: "Thank you",
  robots: { index: false, follow: false },
};

export default function ProSuccessPage() {
  return (
    <div className="page section" style={{ maxWidth: 720 }}>
      <Celebrate />
      <span className="eyebrow">Payment received</span>
      <h1>Thanks for buying Pro</h1>
      <p className="lede">Pro is unlocked on this device. Every layout and frame is yours. Here&apos;s your restore code for your other phones and laptops.</p>
      <MyCode />
      <p style={{ marginTop: "2rem" }}>
        <Link className="btn btn-primary" href="/booth">
          Back to the booth
        </Link>
      </p>
    </div>
  );
}
