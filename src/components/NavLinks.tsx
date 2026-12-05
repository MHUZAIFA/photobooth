"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/booth", label: "Booth" },
  { href: "/poses", label: "Poses" },
  { href: "/gallery", label: "Gallery" },
  { href: "/pro", label: "Pro" },
] as const;

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`) || (href === "/booth" && pathname.startsWith("/s/"));
}

function Links({ pathname }: { pathname: string | null }) {
  return (
    <div className="nav-links">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={pathname && isCurrent(pathname, l.href) ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </div>
  );
}

export function NavLinks() {
  return <Links pathname={usePathname()} />;
}

/** Shown while the current path is unknown (during prerendering). */
export function StaticNavLinks() {
  return <Links pathname={null} />;
}

const ICONS: Record<(typeof LINKS)[number]["href"], React.ReactNode> = {
  "/booth": <path d="M4 7h3l2-2h6l2 2h3v12H4zM12 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />,
  "/poses": <path d="M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 3 6 1 6-1M12 10v5l-3 6m3-6 3 6" />,
  "/gallery": <path d="M4 4h7v9H4zM13 4h7v6h-7zM13 12h7v8h-7zM4 15h7v5H4z" />,
  "/pro": <path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7Z" />,
};

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="mobile-nav" aria-label="Main">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={isCurrent(pathname, l.href) ? "page" : undefined}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
            {ICONS[l.href]}
          </svg>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
