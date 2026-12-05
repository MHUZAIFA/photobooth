import type { Metadata } from "next";
import { Suspense } from "react";
import { DigitalCopy } from "@/components/DigitalCopy";

export const metadata: Metadata = {
  title: "Your digital copy",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CopyPage() {
  return (
    <Suspense fallback={<p className="status page section">Developing your strip…</p>}>
      <DigitalCopy />
    </Suspense>
  );
}
