"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { stripApi, type StripMeta } from "@/lib/client/api";
import { SignInToKeep, useAccount } from "./Account";
import { useToast } from "./Providers";
import { Icon } from "./Icon";
import { QrCode } from "./QrCode";

export function Album() {
  const account = useAccount();
  const toast = useToast();
  const [items, setItems] = useState<StripMeta[] | null>(null);
  const [qrFor, setQrFor] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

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
      <p className="album-count status">
        {items.length} {items.length === 1 ? "strip" : "strips"}
      </p>
      <ul className="album-grid">
        {items.map((it) => {
          const when = new Date(it.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
          return (
            <li key={it.id} className="album-card">
              <Link className="album-thumb" href={`/c/${it.id}`} aria-label={`Open ${it.caption || "strip"} from ${when}`}>
                {qrFor === it.id ? (
                  <QrCode value={`${window.location.origin}/c/${it.id}`} size={160} label="QR code for this strip" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/strips/${it.id}/image`} alt={it.caption ? `Strip: ${it.caption}` : "Your strip"} loading="lazy" />
                )}
              </Link>
              <div className="album-meta">
                <strong>{it.caption || "Untitled strip"}</strong>
                <span>{when}</span>
              </div>
              {confirming === it.id ? (
                <div className="album-actions">
                  <span className="album-confirm">Delete for good?</span>
                  <button type="button" className="btn btn-small btn-danger" onClick={() => remove(it.id)}>
                    Delete
                  </button>
                  <button type="button" className="btn btn-small" onClick={() => setConfirming(null)}>
                    Keep
                  </button>
                </div>
              ) : (
                <div className="album-actions">
                  <Link className="btn btn-small" href={`/c/${it.id}`}>
                    Open
                  </Link>
                  <button type="button" className="btn btn-small" aria-pressed={qrFor === it.id} onClick={() => setQrFor(qrFor === it.id ? null : it.id)}>
                    <Icon name="qr" size={16} />
                    QR
                  </button>
                  <button type="button" className="btn btn-small btn-quiet-danger" onClick={() => setConfirming(it.id)}>
                    Delete
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
