"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect } from "react";

export type RouteWidthKind = "full" | "prose" | "page";

export function routeWidth(pathname: string): RouteWidthKind {
  if (pathname === "/booth" || pathname.startsWith("/booth/") || pathname.startsWith("/s/")) return "full";
  if (pathname === "/privacy" || pathname === "/terms") return "prose";
  return "page";
}

export function RouteWidth() {
  const pathname = usePathname() ?? "";
  useLayoutEffect(() => {
    document.documentElement.dataset.route = routeWidth(pathname);
  }, [pathname]);
  return null;
}
