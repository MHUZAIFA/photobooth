"use client";

import { useEffect, useState } from "react";
import type { LayoutDef, Role } from "@/lib/layouts";
import { useCopy } from "@/hooks/useCopy";
import { useToast } from "../Providers";
import { QrCode } from "../QrCode";
import { sessionApi } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { forgetBooth, guestLink } from "./boothStore";

interface Props {
  id: string;
  role: Role;
  token: string;
  guestToken?: string;
  layout: LayoutDef;
  expiresAt: number;
  filled: number;
  total: number;
  onClosed: () => void;
  onRemoveMine: () => void;
}

function useCountdown(until: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // The clock only runs in the browser so server and client HTML match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return "";
  const mins = Math.max(0, Math.round((until - now) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function SharePanel({ id, role, token, guestToken, layout, expiresAt, filled, total, onClosed, onRemoveMine }: Props) {
  const toast = useToast();
  const copyText = useCopy();
  const left = useCountdown(expiresAt);
  const [confirming, setConfirming] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    // Built after mount because it needs window.location.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (guestToken) setLink(guestLink(window.location.origin, id, guestToken));
  }, [id, guestToken]);

  async function copy() {
    if (link) await copyText(link, "Link copied. Send it to your person!");
  }

  async function share() {
    if (!link) return;
    if (navigator.share) {
      await navigator.share({ title: "Fill your half of our photo strip", text: "I started a photo strip for us. Fill your half here:", url: link }).catch(() => undefined);
    } else void copy();
  }

  async function destroy() {
    try {
      await sessionApi.destroy(id, token);
      forgetBooth(id);
      toast("Deleted. Every photo in this booth is gone.", "success");
      onClosed();
    } catch (e) {
      toast(errorText(e, "Couldn't delete."), "error");
    }
  }

  return (
    <section className="card glass" style={{ margin: "1.25rem 0 0" }} aria-labelledby="share-title">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", justifyContent: "space-between", alignItems: "baseline" }}>
        <h1 id="share-title" style={{ fontSize: "clamp(1.5rem, 3vw, 2rem)", margin: 0 }}>
          {role === "a" ? "Your shared booth" : "You've been invited to a photo strip"}
        </h1>
        <span className="status">
          {filled}/{total} squares filled · closes in {left || "…"}
        </span>
      </div>

      {role === "a" ? (
        <>
          <p style={{ marginTop: "0.75rem" }}>
            You fill the <strong>{layout.splitLabel.a}</strong>. Send this private link to your person; they fill the{" "}
            <strong>{layout.splitLabel.b}</strong>. Anyone with the link can add photos to their half, so share it only
            with them.
          </p>
          {link ? (
            <div style={{ display: "grid", gap: "0.6rem" }}>
              <label htmlFor="guest-link" className="visually-hidden">
                Invite link
              </label>
              <input id="guest-link" type="text" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
              <div className="invite-row">
                <div className="btn-row">
                  <button type="button" className="btn btn-primary btn-small" onClick={share}>
                    Send the link
                  </button>
                  <button type="button" className="btn btn-small" onClick={copy}>
                    Copy
                  </button>
                  <button type="button" className="btn btn-small" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr}>
                    {showQr ? "Hide QR" : "Show QR"}
                  </button>
                </div>
                {showQr && (
                  <figure className="invite-qr">
                    <QrCode value={link} size={150} label="QR code with the invite link" />
                    <figcaption>Your person scans this with their phone camera, even off a video call.</figcaption>
                  </figure>
                )}
              </div>
            </div>
          ) : (
            <p className="muted">The invite link lives on the device that created this booth.</p>
          )}
        </>
      ) : (
        <p style={{ marginTop: "0.75rem" }}>
          Your person already started this strip. You fill the <strong>{layout.splitLabel.b}</strong>. Take photos or
          upload them; they&apos;ll appear on both screens.
        </p>
      )}

      <details style={{ marginTop: "1rem" }}>
        <summary style={{ cursor: "pointer", fontWeight: 700 }}>Privacy &amp; deleting</summary>
        <p className="muted" style={{ marginTop: "0.6rem" }}>
          Photos in this booth are stored privately and only reachable with your secret links. They&apos;re deleted
          automatically when the booth closes. We never view, analyse or reuse them.
        </p>
        {role === "a" ? (
          confirming ? (
            <div className="btn-row">
              <button type="button" className="btn btn-primary btn-small" onClick={destroy}>
                Yes, delete everything now
              </button>
              <button type="button" className="btn btn-small" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-small" onClick={() => setConfirming(true)}>
              Delete this booth now
            </button>
          )
        ) : (
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              onRemoveMine();
              toast("Your photos were removed from this booth.", "success");
            }}
          >
            Remove my photos
          </button>
        )}
      </details>
    </section>
  );
}
