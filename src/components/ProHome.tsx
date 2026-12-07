"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { stripApi, type StripMeta } from "@/lib/client/api";
import { loadReceipts } from "@/lib/receipts";
import { SignInToKeep, useAccount } from "./Account";
import { Icon, type IconName } from "./Icon";
import { usePro } from "./Providers";
import { Loading, Skeleton } from "./Skeleton";

function Stat({ value, label, href }: { value: React.ReactNode; label: string; href: string }) {
  return (
    <Link href={href} className="home-stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </Link>
  );
}

function RecentSkeleton() {
  return (
    <Loading label="Loading your recent strips…">
      <ul className="home-recent-list" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <Skeleton />
          </li>
        ))}
      </ul>
    </Loading>
  );
}

function Shortcut({ href, icon, label }: { href: string; icon: IconName; label: string }) {
  return (
    <Link href={href} className="home-shortcut">
      <span className="finish-icon">
        <Icon name={icon} size={20} />
      </span>
      {label}
    </Link>
  );
}

export function ProHome() {
  const account = useAccount();
  const { pro, loaded } = usePro();
  const [album, setAlbum] = useState<StripMeta[] | null>(null);
  const [galleryCount, setGalleryCount] = useState<number | null>(null);

  useEffect(() => {
    // localStorage is only readable in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGalleryCount(loadReceipts().length);
  }, []);

  useEffect(() => {
    if (!account.signedIn) return;
    stripApi
      .album()
      .then((r) => setAlbum(r.items))
      .catch(() => setAlbum([]));
  }, [account.signedIn]);

  const recent = album?.slice(0, 6) ?? [];

  return (
    <div className="page section pro-home">
      <header className="section-head">
        <p className="eyebrow">
          {!loaded ? (
            <Skeleton width={90} className="skeleton-text" style={{ display: "inline-block", verticalAlign: "bottom" }} />
          ) : pro ? (
            "Pro unlocked"
          ) : (
            "Your space"
          )}
        </p>
        <h1>Home</h1>
      </header>

      <div className="home-stats">
        <Stat
          href="/album"
          value={
            !account.loaded || (account.signedIn && album === null) ? (
              <Skeleton width="1.2ch" className="skeleton-text" />
            ) : account.signedIn ? (
              album?.length
            ) : (
              "—"
            )
          }
          label="Strips in my album"
        />
        <Stat href="/gallery/mine" value={galleryCount ?? <Skeleton width="1.2ch" className="skeleton-text" />} label="Shared to the gallery" />
        <Stat
          href="/pro"
          value={!loaded ? <Skeleton width="2.6ch" className="skeleton-text" /> : pro ? <Icon name="star" size={22} filled /> : "Free"}
          label={loaded && pro ? "Pro unlocked" : "Plan"}
        />
      </div>

      <nav className="home-shortcuts" aria-label="Shortcuts">
        <Shortcut href="/booth" icon="camera" label="New strip" />
        <Shortcut href="/album" icon="bookmark" label="My album" />
        <Shortcut href="/gallery/mine" icon="heart" label="My gallery strips" />
        <Shortcut href="/gallery" icon="gallery" label="Public gallery" />
      </nav>

      <section aria-labelledby="home-recent" className="home-recent">
        <div className="home-recent-head">
          <h2 id="home-recent">Recent strips</h2>
          {recent.length > 0 && (
            <Link href="/album" className="btn-link">
              See all
            </Link>
          )}
        </div>
        {account.enabled && !account.loaded ? (
          <RecentSkeleton />
        ) : !account.enabled ? (
          <p className="status">Strips you save will show here once accounts are switched on.</p>
        ) : !account.signedIn ? (
          <div className="home-empty">
            <p className="status">Sign in to keep your strips here for good.</p>
            <SignInToKeep>Sign in</SignInToKeep>
          </div>
        ) : album === null ? (
          <RecentSkeleton />
        ) : recent.length === 0 ? (
          <div className="home-empty">
            <p className="status">Nothing saved yet. On the last step, choose Save to album.</p>
            <Link href="/booth" className="btn btn-primary">
              Make a strip
            </Link>
          </div>
        ) : (
          <ul className="home-recent-list">
            {recent.map((it) => (
              <li key={it.id}>
                <Link href={`/c/${it.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/strips/${it.id}/image`} alt={it.caption ? `Strip: ${it.caption}` : "Your strip"} loading="lazy" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
