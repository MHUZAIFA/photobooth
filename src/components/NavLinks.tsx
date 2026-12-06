"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountTab, useAccount } from "./Account";
import { Icon, type IconName } from "./Icon";
import { usePro } from "./Providers";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

const DESKTOP_LINKS: readonly NavItem[] = [
  { href: "/booth", label: "Booth", icon: "camera" },
  { href: "/poses", label: "Poses", icon: "poses" },
  { href: "/gallery", label: "Gallery", icon: "gallery" },
  { href: "/pro", label: "Pro", icon: "star" },
];

const MOBILE_LINKS: readonly NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/poses", label: "Poses", icon: "poses" },
  { href: "/booth", label: "Booth", icon: "camera" },
  { href: "/gallery", label: "Gallery", icon: "gallery" },
];

const PRO_LINK: NavItem = { href: "/pro", label: "Pro", icon: "star" };

export function isCurrent(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`) || (href === "/booth" && pathname.startsWith("/s/"));
}

function currentFor(pathname: string | null, href: string) {
  return pathname && isCurrent(pathname, href) ? "page" : undefined;
}

function Links({ pathname }: { pathname: string | null }) {
  return (
    <div className="nav-links">
      {DESKTOP_LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={currentFor(pathname, l.href)}>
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

function TabLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const current = currentFor(pathname, item.href);
  return (
    <Link href={item.href} aria-current={current} className={item.href === "/booth" ? "tab-booth" : undefined}>
      <Icon name={item.icon} size={22} filled={item.icon === "star" && Boolean(current)} />
      <span>{item.label}</span>
    </Link>
  );
}

/** Phone tab bar. Once someone has Pro or is signed in, the last tab becomes their account. */
export function MobileNav() {
  const pathname = usePathname() ?? "";
  const { pro } = usePro();
  const account = useAccount();
  const showAccount = pro || (account.enabled && account.signedIn);
  return (
    <nav className="mobile-nav" aria-label="Main">
      {MOBILE_LINKS.map((l) => (
        <TabLink key={l.href} item={l} pathname={pathname} />
      ))}
      {showAccount ? <AccountTab current={isCurrent(pathname, "/album") || isCurrent(pathname, "/pro")} /> : <TabLink item={PRO_LINK} pathname={pathname} />}
    </nav>
  );
}

/** Phone header: a Pro badge for Pro members, otherwise a cart that leads to Pro. */
export function HeaderPro() {
  const { pro, loaded } = usePro();
  if (!loaded) return null;
  return pro ? (
    <Link href="/pro" className="header-pro is-pro" aria-label="You have Pro">
      <Icon name="star" size={14} filled />
      Pro
    </Link>
  ) : (
    <Link href="/pro" className="header-pro" aria-label="Get Pro">
      <Icon name="cart" size={20} />
      <span className="header-pro-badge">Pro</span>
    </Link>
  );
}
