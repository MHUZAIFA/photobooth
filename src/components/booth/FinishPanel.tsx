"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { SessionGalleryView } from "@/lib/api-types";
import { getLayout, type Role } from "@/lib/layouts";
import { SignInToKeep, useAccount } from "../Account";
import { STRIP_SAVED_EVENT } from "../FeedbackWidget";
import { errorText } from "@/lib/client/request";
import { useToast } from "../Providers";
import { QrCode } from "../QrCode";
import { canvasToBlob, downloadBlob, renderStripCanvas, stripFilename } from "./exportStrip";
import { GalleryOptIn } from "./GalleryOptIn";
import { hostStrip, stripSignature, type HostedStrip } from "./hosting";
import { papersFor, PrintSheet, type Paper } from "./PrintSheet";
import { filledCount, type BoothState } from "./state";

interface Props {
  state: BoothState;
  locked: boolean;
  /** Pro for this person, or for everyone in this shared booth. */
  pro: boolean;
  onNeedPro: () => void;
  proItems?: React.ReactNode;
  remote: { id: string; token: string; role: Role; gallery: SessionGalleryView | null; refresh: () => void } | null;
}

function expiryText(h: HostedStrip): string {
  if (h.saved || h.expiresAt === null) return "Saved in your album. It stays until you delete it.";
  const hours = Math.max(1, Math.round((h.expiresAt - Date.now()) / 3_600_000));
  return `This link works for ${hours} more hours, then the copy is deleted.`;
}

export function FinishPanel({ state, locked, pro, onNeedPro, proItems, remote }: Props) {
  const toast = useToast();
  const account = useAccount();
  const layout = getLayout(state.layoutId);
  const papers = papersFor(layout);
  const [paper, setPaper] = useState<Paper>(papers[0].id);
  const [busy, setBusy] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  // Signed-in strips are saved anyway, so the QR is on by default for them; guests opt in.
  const [withQr, setWithQr] = useState(false);
  const [phone, setPhone] = useState<HostedStrip | null>(null);
  const [hosted, setHosted] = useState<{ sig: string; strip: HostedStrip } | null>(null);
  const watermark = !pro;
  const [printJob, setPrintJob] = useState<{ url: string; layout: typeof layout; paper: Paper } | null>(null);
  const filled = filledCount(state);
  const complete = filled === state.slots.length;
  const [canShareFiles, setCanShareFiles] = useState(false);
  useEffect(() => {
    // Feature detection has to wait for the browser; the server can't know.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanShareFiles("canShare" in navigator);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (account.signedIn) setWithQr(true);
  }, [account.signedIn]);

  /** Uploads the strip once per version, then reuses the same link. */
  const ensureHosted = useCallback(async (): Promise<HostedStrip> => {
    const sig = stripSignature(state, watermark);
    if (hosted?.sig === sig) return hosted.strip;
    const strip = await hostStrip(state, watermark);
    setHosted({ sig, strip });
    return strip;
  }, [state, watermark, hosted]);

  const guard = (fn: () => Promise<void>, label: string) => async () => {
    if (locked) return onNeedPro();
    setBusy(label);
    try {
      await fn();
    } catch (err) {
      toast(errorText(err, "That didn't work. Please try again."), "error");
    } finally {
      setBusy(null);
    }
  };

  async function renderFinal() {
    const qrUrl = withQr ? (await ensureHosted()).url : null;
    return renderStripCanvas(state, { watermark, qrUrl });
  }

  function saved() {
    window.dispatchEvent(new Event(STRIP_SAVED_EVENT));
    if (!pro) setNudge(true);
  }

  const download = (type: "png" | "jpg") =>
    guard(async () => {
      const blob = await canvasToBlob(await renderFinal(), type === "png" ? "image/png" : "image/jpeg", 0.92);
      downloadBlob(blob, stripFilename(type));
      toast(`Strip downloaded as ${type.toUpperCase()}.`, "success");
      saved();
    }, type);

  const share = guard(async () => {
    const blob = await canvasToBlob(await renderFinal(), "image/jpeg", 0.92);
    const file = new File([blob], stripFilename("jpg"), { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Our photo strip" }).catch(() => undefined);
    } else {
      downloadBlob(blob, file.name);
      toast("Sharing isn't available here, so we downloaded it instead.");
    }
    saved();
  }, "share");

  const print = guard(async () => {
    const blob = await canvasToBlob(await renderFinal(), "image/png");
    setPrintJob({ url: URL.createObjectURL(blob), layout, paper });
    saved();
  }, "print");

  const toPhone = guard(async () => {
    setPhone(await ensureHosted());
    toast("Scan the QR code with your phone.", "success");
    saved();
  }, "phone");

  const saveToAlbum = guard(async () => {
    const strip = await ensureHosted();
    toast(strip.saved ? "Saved to your album." : "Saved for 24 hours.", "success");
    saved();
  }, "album");

  const donePrinting = useCallback(() => {
    setPrintJob((job) => {
      if (job) URL.revokeObjectURL(job.url);
      return null;
    });
  }, []);

  return (
    <div>
      {!complete && (
        <p className="note" style={{ marginBottom: "1rem" }}>
          {filled} of {state.slots.length} squares filled. Empty squares print as blank paper, so go back to Photos if you
          want a full strip.
        </p>
      )}
      {locked && proItems && <div style={{ marginBottom: "1.25rem" }}>{proItems}</div>}

      <h3>Keep it</h3>
      <div className="btn-row">
        <button type="button" className="btn btn-primary" onClick={download("png")} disabled={busy !== null}>
          {busy === "png" ? "Preparing…" : "Download PNG"}
        </button>
        <button type="button" className="btn" onClick={download("jpg")} disabled={busy !== null}>
          {busy === "jpg" ? "Preparing…" : "JPG (smaller)"}
        </button>
        {canShareFiles && (
          <button type="button" className="btn" onClick={share} disabled={busy !== null}>
            {busy === "share" ? "Preparing…" : "Share"}
          </button>
        )}
        <button type="button" className="btn" onClick={toPhone} disabled={busy !== null}>
          {busy === "phone" ? "Preparing…" : "Send to my phone"}
        </button>
      </div>

      <label className="check" style={{ marginTop: "1rem" }}>
        <input type="checkbox" checked={withQr} onChange={(e) => setWithQr(e.target.checked)} />
        <span>
          Print a <strong>scan-for-digital-copy QR</strong> on the strip
          <br />
          <small className="muted">
            {account.signedIn
              ? "The strip is saved to your album, and the QR opens it."
              : "This uploads the finished strip (not your separate photos). The copy is deleted after 24 hours."}
          </small>
        </span>
      </label>

      {account.enabled && (
        <div className="btn-row" style={{ marginTop: "0.9rem" }}>
          {account.signedIn ? (
            <>
              <button type="button" className="btn btn-small" onClick={saveToAlbum} disabled={busy !== null}>
                {busy === "album" ? "Saving…" : "Save to my album"}
              </button>
              <Link href="/album" className="btn btn-quiet btn-small">
                Open my album
              </Link>
            </>
          ) : (
            <>
              <SignInToKeep />
              <span className="status">Signed-in strips stay until you delete them.</span>
            </>
          )}
        </div>
      )}

      <p className="status" style={{ marginTop: "0.75rem" }}>
        Full print quality: 300 dots per inch at {layout.widthIn}×{layout.heightIn} inches.
        {!pro && " Free strips have a small “made with Side by Side” line at the bottom."}
      </p>

      {phone && (
        <div className="phone-handoff glass" role="dialog" aria-labelledby="phone-title">
          <QrCode value={phone.url} size={176} label="QR code that opens your strip on your phone" />
          <div>
            <h4 id="phone-title">Scan with your phone&apos;s camera</h4>
            <p>Your strip opens on your phone, ready to save to your camera roll.</p>
            <p className="status">{expiryText(phone)}</p>
            <p>
              <a href={phone.url} target="_blank" rel="noreferrer">
                Or open the link
              </a>{" "}
              ·{" "}
              <button type="button" className="btn-link" onClick={() => setPhone(null)}>
                Hide
              </button>
            </p>
          </div>
        </div>
      )}

      {nudge && !pro && (
        <div className="upsell glass" role="status">
          <p>
            <strong>Saved! Love how it came out?</strong> Pro removes the credit line and unlocks every layout, frame and
            font, for one small payment, on all your devices.
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary btn-small" onClick={onNeedPro}>
              See Pro
            </button>
            <button type="button" className="btn btn-quiet btn-small" onClick={() => setNudge(false)}>
              No thanks
            </button>
          </div>
        </div>
      )}

      <hr className="divider" />

      <h3 id="paper-label">Print it</h3>
      <div role="radiogroup" aria-labelledby="paper-label" style={{ display: "grid", gap: "0.5rem", marginBottom: "1rem" }}>
        {papers.map((p) => (
          <label key={p.id} className="check">
            <input type="radio" name="paper" checked={paper === p.id} onChange={() => setPaper(p.id)} />
            <span>
              {p.label}
              <br />
              <small className="muted">{p.hint}</small>
            </span>
          </label>
        ))}
      </div>
      <button type="button" className="btn" onClick={print} disabled={busy !== null}>
        {busy === "print" ? "Preparing…" : "Print"}
      </button>
      <p className="status" style={{ marginTop: "0.5rem" }}>
        In the print window, set scale to 100% (or &ldquo;Actual size&rdquo;) and turn off headers and footers.
      </p>

      <hr className="divider" />

      <h3>Public gallery</h3>
      <GalleryOptIn state={state} remote={remote} complete={complete && !locked} watermark={watermark} />

      <PrintSheet job={printJob} onDone={donePrinting} />
    </div>
  );
}
