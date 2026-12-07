"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { isId } from "@/lib/ids";
import { SignInToKeep, useAccount } from "./Account";
import { stripApi, type StripMeta } from "@/lib/client/api";
import { copyDeleteKey } from "./booth/boothStore";
import { downloadBlob } from "./booth/exportStrip";
import { useToast } from "./Providers";
import { Loading, Skeleton, SkeletonButton } from "./Skeleton";

type Meta = StripMeta & { mine: boolean };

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
    stripApi
      .get(id)
      .then((m) => {
        setNow(Date.now());
        setMeta(m);
      })
      .catch(() => setMeta("gone"));
  }, [id, account.signedIn]);

  async function saveToPhone() {
    try {
      const blob = await stripApi.image(id);
      const file = new File([blob], "side-by-side-strip.jpg", { type: "image/jpeg" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => undefined);
      } else {
        downloadBlob(blob, file.name);
        toast("Strip downloaded.", "success");
      }
    } catch {
      toast("Couldn't fetch the strip. Check your connection.", "error");
    }
  }

  async function keep() {
    try {
      await stripApi.claim(id, deleteKey);
      setMeta((m) => (m && m !== "gone" ? { ...m, saved: true, expiresAt: null, mine: true } : m));
      toast("Saved to your album for good.", "success");
    } catch {
      toast("Couldn't save it. It may have been made on another device.", "error");
    }
  }

  async function remove() {
    try {
      await stripApi.remove(id, deleteKey);
      setMeta("gone");
      toast("Deleted.", "success");
    } catch {
      toast("Couldn't delete it.", "error");
    }
  }

  if (meta === null)
    return (
      <Loading label="Developing your strip…" className="page section copy-page">
        <Skeleton className="copy-strip" />
        <div className="copy-side">
          <p className="eyebrow">
            <Skeleton width={130} className="skeleton-text" />
          </p>
          <h1>
            <Skeleton width="min(100%, 320px)" className="skeleton-text" />
          </h1>
          <p className="status">
            <Skeleton width="min(100%, 300px)" className="skeleton-text" />
          </p>
          <div className="btn-row">
            <SkeletonButton className="btn btn-primary" width={160} />
            <SkeletonButton className="btn btn-small" width={140} />
          </div>
          <ul className="trust-list" style={{ listStyle: "none", paddingLeft: 0 }}>
            <li>
              <Skeleton width="min(100%, 380px)" className="skeleton-text" />
            </li>
            <li>
              <Skeleton width="min(100%, 300px)" className="skeleton-text" />
            </li>
          </ul>
        </div>
      </Loading>
    );
  if (meta === "gone")
    return (
      <div className="page section" style={{ maxWidth: 640 }}>
        <h1>This strip has gone</h1>
        <p>
          Guest copies are deleted after 24 hours, or sooner if the person who made it deleted it. If you saved it to your phone, it&apos;s still safe there.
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
