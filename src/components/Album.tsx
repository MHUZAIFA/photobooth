"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SignInToKeep, useAccount } from "./Account";
import { useToast } from "./Providers";
import { QrCode } from "./QrCode";

interface Item {
  id: string;
  caption: string;
  createdAt: number;
}

export function Album() {
  const account = useAccount();
  const toast = useToast();
  const [items, setItems] = useState<Item[] | null>(null);
  const [qrFor, setQrFor] = useState<string | null>(null);

  useEffect(() => {
    if (!account.signedIn) return;
    fetch("/api/album", { cache: "no-store" })
      .then(async (r) => setItems(r.ok ? ((await r.json()) as { items: Item[] }).items : []))
      .catch(() => setItems([]));
  }, [account.signedIn]);

  if (!account.enabled)
    return <p className="note">Accounts aren&apos;t switched on for this site yet.</p>;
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
      <div className="empty card">
        <p>Nothing here yet. On the Finish step, choose “Save to my album”.</p>
        <Link className="btn btn-primary" href="/booth">
          Make a strip
        </Link>
      </div>
    );

  async function remove(id: string) {
    const res = await fetch(`/api/strips/${id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((xs) => xs?.filter((x) => x.id !== id) ?? null);
      toast("Deleted for good.");
    } else toast("Couldn't delete it.", "error");
  }

  return (
    <div className="album-grid">
      {items.map((it) => (
        <figure key={it.id} className="album-item">
          <Link href={`/c/${it.id}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/strips/${it.id}/image`} alt={it.caption ? `Strip: ${it.caption}` : "Your strip"} loading="lazy" />
          </Link>
          <figcaption>
            <span>{it.caption || new Date(it.createdAt).toLocaleDateString()}</span>
            <span className="btn-row" style={{ gap: "0.4rem" }}>
              <button type="button" className="btn-link" onClick={() => setQrFor(qrFor === it.id ? null : it.id)}>
                QR
              </button>
              <button type="button" className="btn-link" onClick={() => remove(it.id)}>
                Delete
              </button>
            </span>
          </figcaption>
          {qrFor === it.id && <QrCode value={`${window.location.origin}/c/${it.id}`} size={140} label="QR code for this strip" />}
        </figure>
      ))}
    </div>
  );
}
