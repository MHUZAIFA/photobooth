"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { SessionGalleryView } from "@/lib/api-types";
import { DOWNLOAD_DPI, PRINT_DPI } from "@/lib/geometry";
import { getLayout, type Role } from "@/lib/layouts";
import { FREE_ALBUM_STRIPS } from "@/lib/pricing";
import { SignInToKeep, useAccount } from "../Account";
import { Icon, type IconName } from "../Icon";
import { errorText } from "@/lib/client/request";
import { useToast } from "../Providers";
import { QrCode } from "../QrCode";
import { canvasToBlob, downloadBlob, renderStripCanvas, stripFilename } from "./exportStrip";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { countStrip } from "@/lib/client/feel";
import { track } from "@/lib/client/usage";
import type { STRIP_WAYS } from "@/lib/usage";
import { offerInstall } from "@/lib/client/install";
import { useModalDialog } from "@/hooks/useModalDialog";
import { AfterSave } from "./AfterSave";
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
  onGetPro: () => void;
  proItems?: React.ReactNode;
  remote: { id: string; token: string; role: Role; gallery: SessionGalleryView | null; refresh: () => void } | null;
  /** Where the main Download button goes: the empty Next spot in the step bar. */
  actionSlot?: HTMLElement | null;
  /** The uploaded copy of this strip. Kept by the booth, so leaving this step doesn't forget it. */
  hosted: HostedCopy | null;
  onHosted: (h: HostedCopy) => void;
  /** Called once the strip is printed, downloaded, shared, saved or given a QR code. */
  onCommit: () => void;
}

export interface HostedCopy {
  sig: string;
  strip: HostedStrip;
}

function ActionButton({
  icon,
  label,
  busy,
  onClick,
  pressed,
  disabled,
}: {
  icon: IconName;
  label: string;
  busy?: boolean;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="finish-action" onClick={onClick} disabled={disabled} aria-pressed={pressed}>
      <span className="finish-icon">
        <Icon name={icon} size={22} />
      </span>
      {busy ? "Preparing…" : label}
    </button>
  );
}

const PHONE = "(max-width: 760px)";

function expiryText(h: HostedStrip): string {
  if (h.saved || h.expiresAt === null) return "Saved in your album. It stays until you delete it.";
  const hours = Math.max(1, Math.round((h.expiresAt - Date.now()) / 3_600_000));
  if (h.albumFull) return `Your album is full (${FREE_ALBUM_STRIPS} strips), so this link works for ${hours} more hours. Get Pro to keep every strip.`;
  return `This link works for ${hours} more hours, then the copy is deleted.`;
}

export function FinishPanel({ state, locked, pro, onNeedPro, onGetPro, proItems, remote, actionSlot, hosted, onHosted, onCommit }: Props) {
  const toast = useToast();
  const account = useAccount();
  const layout = getLayout(state.layoutId);
  const papers = papersFor(layout);
  const [paper, setPaper] = useState<Paper>(papers[0].id);
  const [busy, setBusy] = useState<string | null>(null);
  const asSheet = useMediaQuery(PHONE);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useModalDialog(sheetOpen);
  const [showPrint, setShowPrint] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [milestone, setMilestone] = useState<string | null>(null);
  const [cheer, setCheer] = useState(0);
  const [countedSig, setCountedSig] = useState<string | null>(null);
  // Signed-in strips are saved anyway, so the QR is on by default for them; guests opt in.
  const [withQr, setWithQr] = useState(false);
  const [phone, setPhone] = useState<HostedStrip | null>(null);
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

  /** Uploads the strip once per version, then reuses the same link. */
  const boothId = remote?.role === "a" ? remote.id : undefined;
  const ensureHosted = useCallback(async (): Promise<HostedStrip> => {
    const sig = stripSignature(state, watermark);
    if (hosted?.sig === sig) return hosted.strip;
    const strip = await hostStrip(state, watermark, hosted?.strip, boothId);
    onHosted({ sig, strip });
    return strip;
  }, [state, watermark, hosted, onHosted, boothId]);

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

  async function renderFinal(ppi = PRINT_DPI) {
    const qrUrl = withQr ? (await ensureHosted()).url : null;
    return renderStripCanvas(state, { watermark, qrUrl, ppi });
  }

  /** Shows what happened; the first time a strip is kept, it is counted and celebrated. */
  function saved(message: string, way: (typeof STRIP_WAYS)[number]["id"] | null) {
    setDoneMessage(message);
    if (!way) return;
    onCommit();
    const sig = stripSignature(state, watermark);
    if (countedSig === sig) return;
    setCountedSig(sig);
    track(
      `strip:${way}`,
      `mode:${remote ? "apart" : "together"}`,
      `layout:${state.layoutId}`,
      `frame:${state.settings.frameId}`,
      `filter:${state.settings.filter}`,
    );
    const made = countStrip();
    setMilestone(made.milestone);
    setCheer((c) => c + 1);
    // A good moment to suggest the home screen: right after the first strip, once the confetti settles.
    if (made.total === 1) window.setTimeout(() => offerInstall(), 2500);
  }

  function closeSheet() {
    setSheetOpen(false);
    setShowPrint(false);
    setPhone(null);
    setDoneMessage(null);
  }

  const download = guard(async () => {
    const blob = await canvasToBlob(await renderFinal(DOWNLOAD_DPI), "image/jpeg", 0.95);
    downloadBlob(blob, stripFilename("jpg"));
    toast("Strip downloaded.", "success");
    saved("Your strip is downloaded", "download");
  }, "download");

  const share = guard(async () => {
    const blob = await canvasToBlob(await renderFinal(DOWNLOAD_DPI), "image/jpeg", 0.95);
    const file = new File([blob], stripFilename("jpg"), { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Our photo strip" }).catch(() => undefined);
    } else {
      downloadBlob(blob, file.name);
      toast("Sharing isn't available here, so we downloaded it instead.");
    }
    saved("Your strip is on its way", "share");
  }, "share");

  const print = guard(async () => {
    const blob = await canvasToBlob(await renderFinal(), "image/png");
    setPrintJob({ url: URL.createObjectURL(blob), layout, paper });
    saved("Your strip is ready to print", "print");
  }, "print");

  const toPhone = guard(async () => {
    setPhone(await ensureHosted());
    toast("Scan the QR code with your phone.", "success");
    saved("Your strip is on its way to your phone", "phone");
  }, "phone");

  const saveToAlbum = guard(async () => {
    const strip = await ensureHosted();
    if (strip.albumFull) {
      toast(`Your album holds ${FREE_ALBUM_STRIPS} strips, so this one is kept for 24 hours. Delete one in My album, or get Pro for unlimited.`);
      saved("Saved for 24 hours", "album");
      return;
    }
    toast(strip.saved ? "Saved to your album." : "Saved for 24 hours.", "success");
    saved(strip.saved ? "Saved to your album" : "Saved for 24 hours", "album");
  }, "album");

  const donePrinting = useCallback(() => {
    setPrintJob((job) => {
      if (job) URL.revokeObjectURL(job.url);
      return null;
    });
  }, []);

  const idle = busy !== null;
  const galleryOffer = <GalleryOptIn state={state} remote={remote} complete={complete && !locked} watermark={watermark} />;
  const openButton = asSheet ? (
    <button type="button" className="btn btn-primary" onClick={() => (locked ? onNeedPro() : setSheetOpen(true))} aria-haspopup="dialog">
      <Icon name="download" size={18} />
      Download
    </button>
  ) : (
    <button type="button" className="btn btn-primary" onClick={download} disabled={idle}>
      <Icon name="download" size={18} />
      {busy === "download" ? "Preparing…" : "Download"}
    </button>
  );

  const keepContent = (
    <>
      <div className="finish-actions" role="group" aria-label="Ways to keep your strip">
        {asSheet && <ActionButton icon="download" label="Download" busy={busy === "download"} onClick={download} disabled={idle} />}
        {canShareFiles && <ActionButton icon="share" label="Share" busy={busy === "share"} onClick={share} disabled={idle} />}
        <ActionButton icon="print" label="Print" onClick={() => setShowPrint((v) => !v)} pressed={showPrint} disabled={idle} />
        {account.enabled && account.signedIn ? (
          <ActionButton icon="bookmark" label="Save to album" busy={busy === "album"} onClick={saveToAlbum} disabled={idle} />
        ) : (
          <SignInToKeep className="finish-action">
            <span className="finish-icon">
              <Icon name="bookmark" size={22} />
            </span>
            Save to album
          </SignInToKeep>
        )}
        <ActionButton icon="phone" label="Send to phone" busy={busy === "phone"} onClick={toPhone} disabled={idle} />
        <ActionButton
          icon="qr"
          label={withQr ? "QR on strip" : "Add QR"}
          onClick={() => {
            const next = !withQr;
            setWithQr(next);
            if (next) onCommit();
            saved(next ? "A QR code will be on your strip" : "The QR code is off your strip", null);
          }}
          pressed={withQr}
        />
      </div>

      {withQr && (
        <p className="status sheet-note">
          {account.signedIn
            ? "A scan-for-digital-copy QR goes on the strip. It opens the copy saved in your album."
            : "A scan-for-digital-copy QR goes on the strip. This uploads the finished strip (not your separate photos) for 24 hours."}
        </p>
      )}

      {showPrint && (
        <section className="print-options" aria-labelledby="paper-label">
          <h3 id="paper-label">Paper</h3>
          <div className="chips" role="radiogroup" aria-labelledby="paper-label">
            {papers.map((p) => (
              <label key={p.id} className="chip" title={p.hint}>
                <input type="radio" name="paper" checked={paper === p.id} onChange={() => setPaper(p.id)} />
                <span>{p.label}</span>
              </label>
            ))}
          </div>
          <p className="status">{papers.find((p) => p.id === paper)?.hint} Set scale to 100% and turn off headers and footers.</p>
          <button type="button" className="btn btn-primary" onClick={print} disabled={idle}>
            <Icon name="print" size={18} />
            {busy === "print" ? "Preparing…" : "Print now"}
          </button>
        </section>
      )}

      {phone && (
        <div className="phone-handoff" role="group" aria-labelledby="phone-title">
          <QrCode value={phone.url} size={156} label="QR code that opens your strip on your phone" />
          <div>
            <h4 id="phone-title">Scan with your phone&apos;s camera</h4>
            <p>Your strip opens on your phone, ready to save to your camera roll.</p>
            <p className="status">{expiryText(phone)}</p>
            <p>
              <a href={phone.url} target="_blank" rel="noreferrer">
                Or open the link
              </a>
            </p>
          </div>
        </div>
      )}

      {account.enabled && account.signedIn && (!doneMessage || !asSheet) && (
        <Link href="/album" className="btn-link sheet-album">
          Open my album
        </Link>
      )}

      {asSheet && doneMessage && (
        <AfterSave
          message={doneMessage}
          milestone={milestone}
          cheer={cheer}
          pro={pro}
          onClose={() => closeSheet()}
          onGetPro={() => {
            closeSheet();
            onGetPro();
          }}
          gallery={galleryOffer}
        />
      )}
      {!asSheet && <AfterSave message={doneMessage} milestone={milestone} cheer={cheer} pro={pro} onGetPro={onGetPro} gallery={galleryOffer} />}
    </>
  );

  return (
    <div className="finish">
      {!complete && (
        <p className="note">
          {filled} of {state.slots.length} squares filled. Empty squares print as blank paper.
        </p>
      )}
      {locked && proItems}
      {!actionSlot && openButton}

      {!asSheet && (
        <section className="keep-inline" aria-label="Keep your strip">
          {keepContent}
        </section>
      )}

      {asSheet && (
        <dialog ref={sheetRef} className="sheet action-sheet" aria-labelledby="keep-title" onClose={() => closeSheet()}>
          <div className="sheet-grip" aria-hidden="true" />
          <div className="sheet-body">
            <div className="sheet-title-row">
              <h2 id="keep-title">Keep your strip</h2>
              <button type="button" className="icon-btn sheet-close" onClick={() => closeSheet()} aria-label="Close">
                <Icon name="close" />
              </button>
            </div>

            {keepContent}
          </div>
        </dialog>
      )}

      <PrintSheet job={printJob} onDone={donePrinting} />
      {actionSlot && createPortal(openButton, actionSlot)}
    </div>
  );
}
