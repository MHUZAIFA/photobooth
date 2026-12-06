import { getFrame } from "@/lib/frames";
import { computePageGeometry, PRINT_DPI } from "@/lib/geometry";
import { loadImage } from "@/lib/image";
import { getLayout } from "@/lib/layouts";
import { createCanvas, ensureFontsLoaded, readFontSet, renderStrip, type RenderPhoto } from "@/lib/render";
import type { StripSettings } from "@/lib/api-types";
import type { Crop } from "@/lib/geometry";
import { formatStripDate } from "@/lib/text";
import { qrMatrix } from "@/lib/qr";
import { watermarkText } from "@/lib/watermark";

export function dateTextFor(settings: StripSettings, date = new Date()): string | null {
  if (!settings.showDate) return null;
  const t = settings.text;
  return formatStripDate(date, t.dateStyle, t.dateCustom) || null;
}

/** Anything that describes a strip: the live booth, or a ready-made sample. */
export interface StripSource {
  layoutId: string;
  settings: StripSettings;
  slots: ReadonlyArray<{ url: string; crop: Crop } | null>;
}

export interface ExportOptions {
  /** Pixels per inch: 300 for print, less for uploads and previews. */
  ppi?: number;
  date?: Date;
  /** Free strips carry a small credit line; Pro removes it. */
  watermark: boolean;
  /** Link to print as a QR code in the caption band (the strip's digital copy). */
  qrUrl?: string | null;
}

/** Renders the finished strip at full print resolution (or a smaller `ppi` for uploads). */
export async function renderStripCanvas(state: StripSource, { ppi = PRINT_DPI, date = new Date(), watermark, qrUrl }: ExportOptions): Promise<HTMLCanvasElement> {
  const layout = getLayout(state.layoutId);
  const frame = getFrame(state.settings.frameId);
  const fonts = readFontSet();
  await ensureFontsLoaded(fonts);
  const photos: (RenderPhoto | null)[] = await Promise.all(
    state.slots.map(async (s) => {
      if (!s) return null;
      const img = await loadImage(s.url);
      return { source: img, width: img.naturalWidth, height: img.naturalHeight, crop: s.crop };
    }),
  );
  const g = computePageGeometry(layout, ppi);
  const canvas = createCanvas(g.width, g.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not available");
  renderStrip(ctx, {
    layout,
    frame,
    filter: state.settings.filter,
    caption: state.settings.caption,
    dateText: dateTextFor(state.settings, date),
    text: state.settings.text,
    labels: state.settings.labels,
    watermark: watermark ? watermarkText() : null,
    qr: qrUrl ? qrMatrix(qrUrl) : null,
    photos,
    pixelsPerInch: ppi,
    fonts,
  });
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg", quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), type, quality),
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function stripFilename(ext: "png" | "jpg", date = new Date()) {
  const d = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return `side-by-side-${d}.${ext}`;
}
