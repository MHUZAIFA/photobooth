"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { isId } from "@/lib/ids";
import { SignInToKeep, useAccount } from "./Account";
import { copyDeleteKey } from "./booth/hosting";
import { useToast } from "./Providers";

interface Meta {
  id: string;
  caption: string;
  createdAt: number;
  expiresAt: number | null;
  saved: boolean;
  mine: boolean;
}

/** The page a strip's QR code opens: view it, save it to the phone, keep it, or delete it. */
export function DigitalCopy() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const account = useAccount();
  const [meta, setMeta] = useState<Meta | null | "gone">(null);
  const [deleteKey, setDeleteKey] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!isId(id)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMeta("gone");
      return;
    }
    setDeleteKey(copyDeleteKey(id));
    fetch(`/api/strips/${id}`, { cache: "no-store" })
      .then(async (r) => {
        setNow(Date.now());
        setMeta(r.ok ? ((await r.json()) as Meta) : "gone");
      })
      .catch(() => setMeta("gone"));
  }, [id, account.signedIn]);

  async function saveToPhone() {
    const blob = await (await fetch(`/api/strips/${id}/image`)).blob();
    const file = new File([blob], "side-by-side-strip.jpg", { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => undefined);
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  }

  async function keep() {
    const res = await fetch(`/api/strips/${id}/claim`, { method: "POST", headers: { "x-delete-key": deleteKey ?? "" } });
    if (res.ok) {
      setMeta((m) => (m && m !== "gone" ? { ...m, saved: true, expiresAt: null, mine: true } : m));
      toast("Saved to your album for good.");
    } else toast("Couldn't save it. It may have been made on another device.", "error");
  }

  async function remove() {
    const res = await fetch(`/api/strips/${id}`, { method: "DELETE", headers: { "x-delete-key": deleteKey ?? "" } });
    if (res.ok) {
      setMeta("gone");
      toast("Deleted.");
    } else toast("Couldn't delete it.", "error");
  }

  if (meta === null) return <p className="status page section">Developing your strip…</p>;
  if (meta === "gone")
    return (
      <div className="page section" style={{ maxWidth: 640 }}>
        <h1>This strip has gone</h1>
        <p>
          Guest copies are deleted after 24 hours, or sooner if the person who made it deleted it. If you saved it to
          your phone, it&apos;s still safe there.
        </p>
        <Link className="btn btn-primary" href="/booth">
          Make your own strip
        </Link>
      </div>
    );

  const hoursLeft = meta.expiresAt ? Math.max(1, Math.round((meta.expiresAt - now) / 3_600_000)) : null;
  const canDelete = meta.mine || Boolean(deleteKey);

  return (
    <div className="page section copy-page">
      {/* eslint-disable-next-line @next/next/no-img-element -- served by our API at the right size */}
      <img className="copy-strip" src={`/api/strips/${id}/image`} alt={meta.caption ? `Photo strip: ${meta.caption}` : "Your photo strip"} />
      <div className="copy-side">
        <p className="eyebrow">Your digital copy</p>
        <h1>{meta.caption || "Here's your strip"}</h1>
        <p className="status">
          {meta.saved ? "Saved in an album. This link keeps working until it's deleted." : `This link works for about ${hoursLeft} more hours.`}
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={saveToPhone}>
            Save to my phone
          </button>
          {!meta.saved && account.signedIn && deleteKey && (
            <button type="button" className="btn" onClick={keep}>
              Keep it in my album
            </button>
          )}
          {!meta.saved && <SignInToKeep>Sign in to keep it</SignInToKeep>}
        </div>
        <ul className="trust-list">
          <li>Only people with this link can see it. It isn&apos;t listed anywhere.</li>
          <li>{meta.saved ? "It stays until the owner deletes it." : "It deletes itself automatically. Nothing to clean up."}</li>
        </ul>
        {canDelete && (
          <button type="button" className="btn-link" onClick={remove}>
            Delete this copy now
          </button>
        )}
        <p style={{ marginTop: "2rem" }}>
          <Link href="/booth">Make your own strip →</Link>
        </p>
      </div>
    </div>
  );
}
