"use client";

import { useEffect } from "react";
import { celebrate } from "@/lib/client/feel";

/** Throws confetti once when a page opens, for moments like finishing a purchase. */
export function Celebrate({ size = "big" }: { size?: "small" | "big" }) {
  useEffect(() => {
    const t = setTimeout(() => void celebrate(null, size), 350);
    return () => clearTimeout(t);
  }, [size]);
  return null;
}
