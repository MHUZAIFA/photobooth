"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { stripApi, type StripMeta } from "@/lib/client/api";
import { SignInToKeep, useAccount } from "./Account";
import { FREE_ALBUM_STRIPS } from "@/lib/pricing";
import { usePro, useToast } from "./Providers";
import { Icon } from "./Icon";
import { QrCode } from "./QrCode";

export function Album() {
  const account = useAccount();
  const toast = useToast();
  const { pro } = usePro();
  const [items, setItems] = useState<StripMeta[] | null>(null);
  const [qrFor, setQrFor] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [missing, setMissing] = useState<Set<string>>(() => new Set());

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
  if (!account.loaded) return <p className="status">Loading…</p>;
  if (!account.signedIn)
    return (
      <div className="card glass" style={{ maxWidth: 560 }}>
        <h2>Keep your strips forever</h2>
        <p>Sign in and every strip you save lands here. It stays until you delete it. Guests&apos; copies are deleted after 24 hours.</p>
        <SignInToKeep>Sign in</SignInToKeep>
      </div>
    );
  if (items === null) return <p className="status">Opening your album…</p>;
  const kept = items.filter((it) => !missing.has(it.id)).length;
  if (items.length === 0)
    return (
      <div className="album-empty">
        <Icon name="image" size={28} />
        <p>Nothing here yet. On the Print step, choose “Save to my album”.</p>
      </div>
    );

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
      {pro ? (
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
      <ul className="gallery-grid album-wall">
        {items.map((it) => {
          const when = new Date(it.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
          const name = it.caption || "Your strip";
          return (
            <li key={it.id} className="gallery-item album-item">
              <figure>
                {qrFor === it.id ? (
                  <div className="album-qr">
                    <QrCode value={`${window.location.origin}/c/${it.id}`} size={180} label={`QR code for ${name}`} />
                  </div>
                ) : missing.has(it.id) ? (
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
                    <span className="album-text">
                      {it.caption && <strong>{it.caption}</strong>}
                      <span>{when}</span>
                    </span>
                    <span className="album-buttons">
                      <button
                        type="button"
                        className={`album-btn${qrFor === it.id ? " is-on" : ""}`}
                        aria-pressed={qrFor === it.id}
                        aria-label={`QR code for ${name}`}
                        title="QR code"
                        onClick={() => setQrFor(qrFor === it.id ? null : it.id)}
                      >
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
                  </figcaption>
                )}
              </figure>
            </li>
          );
        })}
      </ul>
    </>
  );
}
