import type { LayoutDef, Rect } from "./layouts";

export const PRINT_DPI = 300;
/** Downloads and shares: twice print resolution, about 4K on the long edge of a 6 inch strip. */
export const DOWNLOAD_DPI = 600;

export interface Crop {
  /** Horizontal focus, 0 = left edge, 1 = right edge. */
  x: number;
  /** Vertical focus, 0 = top edge, 1 = bottom edge. */
  y: number;
  /** 1 = fill the square exactly, up to 3 = zoomed in. */
  zoom: number;
}

export const DEFAULT_CROP: Crop = { x: 0.5, y: 0.5, zoom: 1 };
export const MAX_ZOOM = 3;

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeCrop(crop: Partial<Crop> | null | undefined): Crop {
  return {
    x: clamp(crop?.x ?? 0.5, 0, 1),
    y: clamp(crop?.y ?? 0.5, 0, 1),
    zoom: clamp(crop?.zoom ?? 1, 1, MAX_ZOOM),
  };
}

export interface PageGeometry {
  width: number;
  height: number;
  margin: number;
  photoArea: Rect;
  footer: Rect;
  slots: Rect[];
}

/**
 * Turns a layout into pixel rectangles for a canvas `scale` pixels per inch wide.
 * Values are rounded so neighbouring photos never overlap by a sub-pixel seam.
 */
export function computePageGeometry(layout: LayoutDef, pixelsPerInch: number): PageGeometry {
  const width = Math.round(layout.widthIn * pixelsPerInch);
  const height = Math.round(layout.heightIn * pixelsPerInch);
  const margin = layout.marginIn * pixelsPerInch;
  const footerH = layout.footerIn * pixelsPerInch;

  const photoArea: Rect = {
    x: margin,
    y: margin,
    w: width - margin * 2,
    h: height - margin * 2 - footerH,
  };
  const footer: Rect = { x: margin, y: photoArea.y + photoArea.h, w: photoArea.w, h: footerH + margin * 0.4 };

  const slots = layout.cells.map((c) => {
    const x = Math.round(photoArea.x + c.x * photoArea.w);
    const y = Math.round(photoArea.y + c.y * photoArea.h);
    const right = Math.round(photoArea.x + (c.x + c.w) * photoArea.w);
    const bottom = Math.round(photoArea.y + (c.y + c.h) * photoArea.h);
    return { x, y, w: right - x, h: bottom - y };
  });

  return { width, height, margin, photoArea, footer, slots };
}

/**
 * The part of a source image to draw so it covers a box completely (like CSS
 * object-fit: cover), then zoomed and panned by the crop.
 */
export function coverSourceRect(imgW: number, imgH: number, boxW: number, boxH: number, crop: Crop): Rect {
  const c = normalizeCrop(crop);
  const boxRatio = boxW / boxH;
  const imgRatio = imgW / imgH;

  let w: number;
  let h: number;
  if (imgRatio > boxRatio) {
    h = imgH;
    w = imgH * boxRatio;
  } else {
    w = imgW;
    h = imgW / boxRatio;
  }
  w /= c.zoom;
  h /= c.zoom;

  const x = (imgW - w) * c.x;
  const y = (imgH - h) * c.y;
  return { x, y, w, h };
}

/** Scales width/height down so the longest edge is at most `max`, keeping the ratio. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const k = max / longest;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}
