"use client";

import { useEffect, useState } from "react";
import type { SessionView } from "@/lib/api-types";
import type { LayoutDef, Role } from "@/lib/layouts";
import { useCopy } from "@/hooks/useCopy";
import { canAskToNotify } from "@/lib/client/notifications";
import { enableNotifications } from "@/lib/client/push";
import { useToast } from "../Providers";
import { Icon } from "../Icon";
import { QrCode } from "../QrCode";
import { sessionApi } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { forgetBooth, guestLink, loadBooth, saveBooth } from "./boothStore";
import { progressOf } from "./BoothWatcher";

interface Props {
  id: string;
  role: Role;
  token: string;
  guestToken?: string;
  layout: LayoutDef;
  view: SessionView;
  expiresAt: number;
  filled: number;
  total: number;
  onClosed: () => void;
  onRemoveMine: () => void;
  /** The short version on the last step: link and progress only. */
  compact?: boolean;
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

function statusLine(role: Role, p: ReturnType<typeof progressOf>) {
  if (p.ready) return "Both halves are in. Your strip is ready to download.";
  if (role === "a")
    return p.theirsDone ? "Your person is done. Fill your squares to finish." : "Waiting for your person. We'll let you know when they've added their photos.";
  return p.mineDone ? "Done! We'll let your person know." : "Add your photos to finish the strip.";
}

export function SharePanel({ id, role, token, guestToken, layout, view, expiresAt, filled, total, onClosed, onRemoveMine, compact = false }: Props) {
  const toast = useToast();
  const copyText = useCopy();
  const left = useCountdown(expiresAt);
  const [confirming, setConfirming] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [canAsk, setCanAsk] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [looked, setLooked] = useState(false);
  const progress = progressOf(view, role);

  useEffect(() => {
    // Built after mount because it needs window.location, this device's storage and the Notification API.
    const key = guestToken ?? loadBooth(id)?.guestToken;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (key) setLink(guestLink(window.location.origin, id, key));
    setLooked(true);
    setCanAsk(canAskToNotify());
  }, [id, guestToken]);

  async function copy() {
    if (link) await copyText(link, "Link copied. Send it to your person!");
  }

  async function share() {
    if (!link) return;
    if (navigator.share) {
      await navigator
        .share({ title: "Add your photos to our strip", text: "I started a photo strip for us. Add your photos here:", url: link })
        .catch(() => undefined);
    } else void copy();
  }

  async function renewLink() {
    setRenewing(true);
    try {
      const { guestToken: fresh } = await sessionApi.renewInvite(id, token);
      const stored = loadBooth(id);
      if (stored) saveBooth(id, { ...stored, guestToken: fresh });
      setLink(guestLink(window.location.origin, id, fresh));
    } catch (e) {
      toast(errorText(e, "Couldn't make a new link."), "error");
    } finally {
      setRenewing(false);
    }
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

  const showLink = role === "a" && link && !progress.ready;
  const linkElsewhere = role === "a" && looked && !link && !progress.ready;

  return (
    <section className={`share-panel${compact ? " is-compact" : ""}`} aria-labelledby="share-title">
      <div className="share-head">
        <h2 id="share-title">{role === "a" ? (progress.ready ? "Your shared strip" : "Send this to your person") : "Your half of the strip"}</h2>
        <span className="status">
          {filled}/{total} · {left || "…"} left
        </span>
      </div>

      <p className={`share-status${progress.ready ? " is-ready" : ""}`}>
        <Icon name={progress.ready ? "check" : "users"} size={18} filled={progress.ready} />
        {statusLine(role, progress)}
      </p>

      {!compact && role === "b" && (
        <p className="status">
          You fill the <strong>{layout.splitLabel.b}</strong>.
        </p>
      )}

      {showLink && (
        <div className="share-link">
          <label htmlFor="guest-link" className="visually-hidden">
            Invite link
          </label>
          <input id="guest-link" type="text" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <div className="btn-row">
            <button type="button" className="btn btn-primary btn-small" onClick={share}>
              <Icon name="share" size={16} />
              Send
            </button>
            <button type="button" className="btn btn-small" onClick={copy}>
              <Icon name="link" size={16} />
              Copy
            </button>
            <button type="button" className="btn btn-small" onClick={() => setShowQr((v) => !v)} aria-pressed={showQr}>
              <Icon name="qr" size={16} />
              QR
            </button>
          </div>
          {showQr && <QrCode value={link} size={150} label="QR code with the invite link" />}
        </div>
      )}

      {linkElsewhere && (
        <div className="share-link">
          <p className="status">The link was made on another device. A new link replaces it, and the old one stops working.</p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary btn-small" onClick={() => void renewLink()} disabled={renewing}>
              <Icon name="link" size={16} />
              {renewing ? "Making a link…" : "Make a new link"}
            </button>
          </div>
        </div>
      )}

      {canAsk && !progress.ready && (
        <button type="button" className="btn btn-small share-notify" onClick={() => void enableNotifications().then(() => setCanAsk(canAskToNotify()))}>
          <Icon name="bell" size={16} />
          Notify me on this device too
        </button>
      )}

      {!compact && (
        <details className="share-privacy">
          <summary>Privacy &amp; deleting</summary>
          <p className="status">Photos here are private and deleted when the booth closes.</p>
          {role === "a" ? (
            confirming ? (
              <div className="btn-row">
                <button type="button" className="btn btn-primary btn-small" onClick={destroy}>
                  Yes, delete everything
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
      )}
    </section>
  );
}
