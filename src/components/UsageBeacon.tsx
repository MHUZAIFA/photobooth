"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/client/usage";
import { usageRoute } from "@/lib/usage";

const VISIT_KEY = "sbs-visit-counted";

/** Counts one visit per browser tab session, and each page view by section. */
export function UsageBeacon() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const events = [`view:${usageRoute(pathname)}`];
    try {
      if (!sessionStorage.getItem(VISIT_KEY)) {
        sessionStorage.setItem(VISIT_KEY, "1");
        events.unshift("visit");
      }
    } catch {}
    track(...events);
  }, [pathname]);
  return null;
}
