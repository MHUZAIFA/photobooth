import type { Metadata } from "next";
import { Suspense } from "react";
import { SharedBooth } from "@/components/booth/SharedBooth";

export const metadata: Metadata = {
  title: "Shared booth",
  description: "Fill your half of a shared photo strip.",
  // Private links should never end up in search results.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function SharedBoothPage() {
  return (
    <Suspense
      fallback={
        <p className="page section status" role="status">
          Opening the booth…
        </p>
      }
    >
      <SharedBooth />
    </Suspense>
  );
}
