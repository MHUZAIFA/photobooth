import Link from "next/link";
import { Suspense } from "react";
import { AccountButtons } from "./Account";
import { LogoMark } from "./Logo";
import { BoothWatcher } from "./booth/BoothWatcher";
import { InstallPrompt } from "./InstallPrompt";
import { HeaderBell, HeaderPro, MobileNav, NavLinks, StaticNavLinks } from "./NavLinks";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function SiteHeader() {
  return (
    <>
      <header className="site-header">
        <div className="page">
          <Link href="/" className="logo" aria-label="Side by Side, home">
            <LogoMark />
            <span>Side by Side</span>
          </Link>
          <nav className="nav" aria-label="Main">
            <Suspense fallback={<StaticNavLinks />}>
              <NavLinks />
            </Suspense>
            <HeaderBell />
            <HeaderPro />
            <div className="header-extras">
              <AccountButtons />
              <ThemeSwitcher />
            </div>
          </nav>
        </div>
      </header>
      <Suspense fallback={null}>
        <MobileNav />
        <BoothWatcher />
        <InstallPrompt />
      </Suspense>
    </>
  );
}
