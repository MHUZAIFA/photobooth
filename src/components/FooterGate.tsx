"use client";

import { usePathname } from "next/navigation";

const APP_SCREENS = ["/booth", "/s/"];

export function FooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  if (APP_SCREENS.some((p) => pathname.startsWith(p))) return null;
  return <>{children}</>;
}
