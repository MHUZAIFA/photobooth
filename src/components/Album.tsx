"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { stripApi, type AlbumStrip } from "@/lib/client/api";
import { SignInToKeep, useAccount } from "./Account";
import { FREE_ALBUM_STRIPS } from "@/lib/pricing";
import { usePro, useToast } from "./Providers";
import { Icon } from "./Icon";
import { QrViewer } from "./QrViewer";
import { Loading, Skeleton, SkeletonButton } from "./Skeleton";

export function Album() {
  const account = useAccount();
  const toast = useToast();
  const { pro, loaded: proLoaded } = usePro();
  const [items, setItems] = useState<AlbumStrip[] | null>(null);
  const [qrFor, setQrFor] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [missing, setMissing] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!account.signedIn) return;
    stripApi
      .album()
      .then((r) => setItems(r.items))
      .catch(() => {
        setItems([]);
        toast("Your album couldn't load. Please refresh.", "error");
      });
  }, [account.signedIn, toast]);

  if (!account.enabled) return <p className="note">Accounts aren&apos;t switched on for this site yet.</p>;
  if (!account.loaded) return <AlbumSkeleton />;
  if (!account.signedIn)
    return (
      <div className="card glass" style={{ maxWidth: 560 }}>
        <h2>Keep your strips forever</h2>
        <p>Sign in and every strip you save lands here. It stays until you delete it. Guests&apos; copies are deleted after 24 hours.</p>
        <SignInToKeep>Sign in</SignInToKeep>
      </div>
    );
  if (items === null) return <AlbumSkeleton />;
  const kept = items.filter((it) => !missing.has(it.id)).length;
  if (items.length === 0)
    return (
      <div className="album-empty">
        <Icon name="image" size={28} />
        <p>Nothing here yet. On the Print step, choose “Save to my album”.</p>
      </div>
    );

  const months = byMonth(items);
  const latestKey = dayKey(new Date(Math.max(...items.map((it) => it.createdAt))));
  const openDay = selected && items.some((it) => dayKey(new Date(it.createdAt)) === selected) ? selected : latestKey;
  const openStrips = items.filter((it) => dayKey(new Date(it.createdAt)) === openDay);
  const openMonth = openDay.slice(0, 7);
  const openLabel = new Date(`${openDay}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const todayKey = dayKey(new Date());
  const weekdays = weekdayNames();
  const qrStrip = items.find((it) => it.id === qrFor) ?? null;

  async function remove(id: string) {
    try {
      await stripApi.remove(id);
      setItems((xs) => xs?.filter((x) => x.id !== id) ?? null);
      toast("Deleted for good.", "success");
    } catch {
      toast("Couldn't delete it.", "error");
    }
  }

  return (
    <>
      {!proLoaded ? (
        <LimitSkeleton />
      ) : pro ? (
        <p className="album-count status">
          {kept} {kept === 1 ? "strip" : "strips"}
        </p>
      ) : (
        <div className={`album-limit${kept >= FREE_ALBUM_STRIPS ? " is-full" : ""}`}>
          <p>
            {kept >= FREE_ALBUM_STRIPS
              ? `Your album is full: ${FREE_ALBUM_STRIPS} of ${FREE_ALBUM_STRIPS} strips. New strips are kept for 24 hours.`
              : `${kept} of ${FREE_ALBUM_STRIPS} strips in your free album.`}
          </p>
          <Link className="btn btn-small" href="/pro">
            Keep every strip with Pro
          </Link>
        </div>
      )}
      <div className="album-calendar">
        {months.map((m) => (
          <section key={m.key} className="album-month" aria-labelledby={`month-${m.key}`}>
            <h2 id={`month-${m.key}`} className="album-month-title">
              {m.label}
              <span>
                {m.count} {m.count === 1 ? "strip" : "strips"}
              </span>
            </h2>
            <div className="album-days">
              {weekdays.map((w) => (
                <span key={w} className="album-weekday" aria-hidden="true">
                  {w}
                </span>
              ))}
              {m.cells.map((c, idx) =>
                c === null ? (
                  <span key={`pad-${idx}`} className="album-day is-pad" aria-hidden="true" />
                ) : c.strips.length === 0 ? (
                  <span key={c.key} className={`album-day${c.key === todayKey ? " is-today" : ""}`}>
                    <span className="album-day-num">{c.day}</span>
                  </span>
                ) : (
                  <button
                    key={c.key}
                    type="button"
                    className={`album-day has-strips${c.key === openDay ? " is-open" : ""}${c.key === todayKey ? " is-today" : ""}`}
                    aria-pressed={c.key === openDay}
                    aria-label={`${c.label}: ${c.strips.length} ${c.strips.length === 1 ? "strip" : "strips"}`}
                    onClick={() => setSelected(c.key)}
                  >
                    {missing.has(c.strips[0].id) ? null : (
                      // eslint-disable-next-line @next/next/no-img-element -- served by our own API
                      <img
                        src={`/api/strips/${c.strips[0].id}/image`}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={() => setMissing((x) => new Set(x).add(c.strips[0].id))}
                      />
                    )}
                    <span className="album-day-num">{c.day}</span>
                    {c.strips.length > 1 && <span className="album-day-more">{c.strips.length}</span>}
                  </button>
                ),
              )}
            </div>
            {openMonth === m.key && openStrips.length > 0 && (
              <div className="album-day-detail">
                <h3>{openLabel}</h3>
                <ul className="gallery-grid album-wall">
                  {openStrips.map((it) => {
                    const when = new Date(it.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
                    const name = it.caption || "Your strip";
                    return (
                      <li key={it.id} className="gallery-item album-item">
                        <figure>
                          {missing.has(it.id) ? (
                            <div className="album-missing">
                              <Icon name="image" size={24} />
                              <span>This strip&apos;s image was lost, so it&apos;s been removed from your album.</span>
                            </div>
                          ) : (
                            <Link className="album-open" href={`/c/${it.id}`} aria-label={`Open ${name} from ${when}`}>
                              {/* eslint-disable-next-line @next/next/no-img-element -- served by our own API */}
                              <img
                                src={`/api/strips/${it.id}/image`}
                                alt={it.caption ? `Strip: ${it.caption}` : "Your strip"}
                                loading="lazy"
                                decoding="async"
                                onError={() => setMissing((m) => new Set(m).add(it.id))}
                              />
                            </Link>
                          )}
                          {confirming === it.id ? (
                            <figcaption className="album-bar album-confirm-bar">
                              <span>Delete for good?</span>
                              <span className="album-buttons">
                                <button type="button" className="btn btn-small" onClick={() => setConfirming(null)}>
                                  Keep
                                </button>
                                <button type="button" className="btn btn-small btn-danger" onClick={() => remove(it.id)}>
                                  Delete
                                </button>
                              </span>
                            </figcaption>
                          ) : (
                            <figcaption className="album-bar">
                              <span className="album-head">
                                <strong className="album-title" title={name}>
                                  {name}
                                </strong>
                                <span className="album-time">{when}</span>
                              </span>
                              <span className="album-buttons">
                                {it.booth && (
                                  <Link
                                    className="album-btn"
                                    href={`/s/${it.booth}?step=layout`}
                                    aria-label={`Get the invite link for ${name}`}
                                    title="Get the invite link"
                                  >
                                    <Icon name="link" size={18} />
                                  </Link>
                                )}
                                <button type="button" className="album-btn" aria-label={`QR code for ${name}`} title="QR code" onClick={() => setQrFor(it.id)}>
                                  <Icon name="qr" size={18} />
                                </button>
                                <button
                                  type="button"
                                  className="album-btn album-btn-danger"
                                  aria-label={`Delete ${name}`}
                                  title="Delete"
                                  onClick={() => setConfirming(it.id)}
                                >
                                  <Icon name="trash" size={18} />
                                </button>
                              </span>
                              {it.booth && <span className="album-waiting">Waiting for your person</span>}
                            </figcaption>
                          )}
                        </figure>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        ))}
      </div>
      <QrViewer
        url={qrStrip ? `${window.location.origin}/c/${qrStrip.id}` : null}
        title={qrStrip?.caption || "Your strip"}
        subtitle={
          qrStrip ? new Date(qrStrip.createdAt).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : undefined
        }
        onClose={() => setQrFor(null)}
      />
    </>
  );
}

function LimitSkeleton() {
  return (
    <div className="album-limit" aria-hidden="true">
      <p>
        <Skeleton width={230} className="skeleton-text" />
      </p>
      <SkeletonButton className="btn btn-small" width={190} />
    </div>
  );
}

/** This month's calendar, the way the album opens, with empty days waiting for strips. */
function AlbumSkeleton() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return (
    <Loading label="Opening your album…">
      <LimitSkeleton />
      <div className="album-calendar" aria-hidden="true">
        <section className="album-month">
          <h2 className="album-month-title">
            <Skeleton width={170} className="skeleton-text" />
          </h2>
          <div className="album-days">
            {weekdayNames().map((w) => (
              <span key={w} className="album-weekday">
                {w}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`pad-${i}`} className="album-day is-pad" />
            ))}
            {Array.from({ length: days }, (_, i) => (
              <span key={i} className="album-day skeleton" />
            ))}
          </div>
        </section>
      </div>
    </Loading>
  );
}

type DayCell = { key: string; day: number; label: string; strips: AlbumStrip[] };
type Month = { key: string; label: string; count: number; cells: (DayCell | null)[] };

const pad = (n: number) => String(n).padStart(2, "0");

function dayKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function weekdayNames() {
  return Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: "short" }));
}

function byMonth(items: AlbumStrip[]): Month[] {
  const sorted = [...items].sort((a, b) => b.createdAt - a.createdAt);
  const groups = new Map<string, AlbumStrip[]>();
  for (const it of sorted) {
    const d = new Date(it.createdAt);
    const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }
  return [...groups.entries()].map(([key, strips]) => {
    const [y, m] = key.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const days = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    const cells: (DayCell | null)[] = Array.from({ length: lead }, () => null);
    for (let day = 1; day <= days; day++) {
      const date = new Date(y, m - 1, day);
      const k = dayKey(date);
      cells.push({
        key: k,
        day,
        label: date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }),
        strips: strips.filter((s) => dayKey(new Date(s.createdAt)) === k),
      });
    }
    return { key, label: first.toLocaleDateString(undefined, { month: "long", year: "numeric" }), count: strips.length, cells };
  });
}
