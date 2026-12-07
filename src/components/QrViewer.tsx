"use client";

import { useModalDialog } from "@/hooks/useModalDialog";
import { Icon } from "./Icon";
import { useToast } from "./Providers";
import { QrCode } from "./QrCode";

interface Props {
  url: string | null;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

export function QrViewer({ url, title, subtitle, onClose }: Props) {
  const ref = useModalDialog(url !== null);
  const toast = useToast();

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied.", "success");
    } catch {
      toast("Couldn't copy the link.", "error");
    }
  }

  return (
    <dialog ref={ref} className="qr-viewer" aria-label={`QR code for ${title}`} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <button type="button" className="icon-btn qr-viewer-close" onClick={onClose} aria-label="Close">
        <Icon name="close" />
      </button>
      {url && (
        <div className="qr-viewer-body">
          <QrCode value={url} size={512} label={`QR code for ${title}`} />
          <div className="qr-viewer-text">
            <strong>{title}</strong>
            {subtitle && <span>{subtitle}</span>}
            <span>Point a phone camera at the code to open this strip.</span>
          </div>
          <button type="button" className="btn btn-small" onClick={copy}>
            <Icon name="link" size={18} />
            Copy link
          </button>
        </div>
      )}
    </dialog>
  );
}
