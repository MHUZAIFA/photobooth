"use client";

import { useModalDialog } from "@/hooks/useModalDialog";
import { useZoomPan } from "@/hooks/useZoomPan";
import { Icon } from "./Icon";

interface Props {
  open: boolean;
  onClose: () => void;
  src: string | null;
  alt: string;
  caption?: string;
}

const STEP = 1.5;

/** Full-screen strip: pinch or double-tap to zoom, drag to look around, swipe down or Esc to close. */
export function StripViewer({ open, onClose, src, alt, caption }: Props) {
  const ref = useModalDialog(open);
  const { view, handlers, reset, zoomBy, pullDown } = useZoomPan({ onDismiss: onClose });
  const zoomed = view.scale > 1;

  function close() {
    reset();
    onClose();
  }

  return (
    <dialog
      ref={ref}
      className="viewer"
      aria-label={caption ? `${alt}: ${caption}` : alt}
      onClose={close}
      onKeyDown={(e) => {
        if (e.key === "+" || e.key === "=") zoomBy(STEP);
        else if (e.key === "-") zoomBy(1 / STEP);
        else if (e.key === "0") reset();
      }}
    >
      <div className="viewer-bar">
        <span className="viewer-hint" aria-hidden="true">
          {zoomed ? "Drag to look around" : "Pinch or double-tap to zoom"}
        </span>
        <div className="viewer-tools">
          <button type="button" className="icon-btn" onClick={() => zoomBy(1 / STEP)} disabled={!zoomed} aria-label="Zoom out">
            <Icon name="minus" />
          </button>
          <button type="button" className="icon-btn" onClick={() => zoomBy(STEP)} aria-label="Zoom in">
            <Icon name="plus" />
          </button>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close full screen">
            <Icon name="close" />
          </button>
        </div>
      </div>
      <div
        className="viewer-stage"
        {...handlers}
        style={{ opacity: pullDown ? Math.max(0.4, 1 - pullDown / 400) : undefined }}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL or our own API image
          <img
            src={src}
            alt={alt}
            draggable={false}
            style={{ transform: `translate3d(${view.x}px, ${view.y + pullDown}px, 0) scale(${view.scale})` }}
          />
        )}
      </div>
      {caption && <p className="viewer-caption">{caption}</p>}
    </dialog>
  );
}
