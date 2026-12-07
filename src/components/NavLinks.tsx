"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountTab } from "./Account";
import { Icon, type IconName } from "./Icon";
import { usePro } from "./Providers";
import { Skeleton } from "./Skeleton";
import { haptic } from "@/lib/client/feel";
import { useUnreadCount } from "@/lib/client/notifications";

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

const GALLERY_TAB: NavItem = { href: "/gallery", label: "Gallery", icon: "gallery" };
const HOME_TAB: NavItem = { href: "/me", label: "Home", icon: "home" };
const POSES_TAB: NavItem = { href: "/poses", label: "Poses", icon: "poses" };
const BOOTH_TAB: NavItem = { href: "/booth", label: "Booth", icon: "camera" };
const PRO_TAB: NavItem = { href: "/pro", label: "Pro", icon: "star" };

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

function TabSkeleton() {
  return (
    <span className="tab-skeleton" aria-hidden="true">
      <Skeleton width={22} height={22} radius={7} />
      <Skeleton width={34} height={8} />
    </span>
  );
}

function TabLink({ item, pathname, unlocked = false }: { item: NavItem; pathname: string; unlocked?: boolean }) {
  const current = currentFor(pathname, item.href);
  const booth = item.href === "/booth";
  return (
    <Link
      href={item.href}
      onClick={() => haptic(booth ? "shutter" : "tap")}
      aria-current={current}
      className={booth ? "tab-booth" : unlocked ? "tab-unlocked" : undefined}
      aria-label={booth ? item.label : undefined}
    >
      <Icon name={item.icon} size={booth ? 28 : 22} filled={unlocked} active={Boolean(current)} />
      {!booth && <span>{item.label}</span>}
    </Link>
  );
}

/**
 * Phone tab bar. Free: Gallery, Poses, Booth, Pro, Account.
 * Pro: Home (their own space), Poses, Booth, Pro (what's unlocked), Account.
 */
export function MobileNav() {
  const pathname = usePathname() ?? "";
  const { pro, loaded } = usePro();
  return (
    <nav className="mobile-nav" aria-label="Main">
      <span className="tab-bar-shadow" aria-hidden="true" />
      {loaded ? <TabLink item={pro ? HOME_TAB : GALLERY_TAB} pathname={pathname} /> : <TabSkeleton />}
      <TabLink item={POSES_TAB} pathname={pathname} />
      <TabLink item={BOOTH_TAB} pathname={pathname} />
      <TabLink item={PRO_TAB} pathname={pathname} unlocked={pro} />
      <AccountTab />
    </nav>
  );
}

/** Phone header: a cart that leads to Pro. Pro members see Pro in the tab bar instead. */
export function HeaderPro() {
  const { pro, loaded } = usePro();
  if (!loaded || pro) return null;
  return (
    <Link href="/pro" className="header-pro" aria-label="Get Pro">
      <Icon name="cart" size={20} />
      <span className="header-pro-badge">Pro</span>
    </Link>
  );
}

/** Bell in the header; a dot shows how many notes are unread. */
export function HeaderBell() {
  const unread = useUnreadCount();
  return (
    <Link href="/notifications" className="header-bell" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} onClick={() => haptic("tap")}>
      <Icon name="bell" size={22} active={unread > 0} />
      {unread > 0 && (
        <span className="header-bell-count" aria-hidden="true">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
