export type FilterId =
  | "none"
  | "mono"
  | "noir"
  | "warm"
  | "sepia"
  | "cool"
  | "faded"
  | "vivid"
  | "rose"
  | "cinema"
  | "digicam"
  | "flash"
  | "disposable"
  | "film35"
  | "glow"
  | "chrome";

export interface FilterDef {
  id: FilterId;
  name: string;
  css: string;
  pro: boolean;
}

export const FILTERS: readonly FilterDef[] = [
  { id: "none", name: "Natural", css: "none", pro: false },
  { id: "mono", name: "Black & white", css: "grayscale(1) contrast(1.12)", pro: false },
  { id: "noir", name: "Noir", css: "grayscale(1) contrast(1.5) brightness(0.95)", pro: false },
  { id: "warm", name: "Golden hour", css: "sepia(0.25) saturate(1.2) brightness(1.04)", pro: false },
  { id: "sepia", name: "Old letter", css: "sepia(0.8) contrast(1.05)", pro: false },
  { id: "cool", name: "Blue hour", css: "saturate(0.95) hue-rotate(-8deg) brightness(1.03)", pro: false },
  { id: "faded", name: "Faded film", css: "contrast(0.85) saturate(0.6) brightness(1.1)", pro: false },
  { id: "vivid", name: "Vivid", css: "saturate(1.5) contrast(1.08)", pro: false },
  { id: "rose", name: "Rosé", css: "sepia(0.2) hue-rotate(-18deg) saturate(1.3) brightness(1.03)", pro: false },
  { id: "cinema", name: "Cinema", css: "contrast(1.15) saturate(1.1) hue-rotate(-6deg)", pro: false },
  { id: "digicam", name: "Digicam", css: "contrast(1.16) saturate(1.12) brightness(1.06) hue-rotate(-6deg)", pro: true },
  { id: "flash", name: "Night flash", css: "contrast(1.32) brightness(1.1) saturate(1.08)", pro: true },
  { id: "disposable", name: "Disposable", css: "sepia(0.3) saturate(1.25) contrast(0.94) brightness(1.06)", pro: true },
  { id: "film35", name: "Film 35", css: "sepia(0.15) contrast(1.06) saturate(0.9) hue-rotate(4deg)", pro: true },
  { id: "glow", name: "Soft glow", css: "brightness(1.1) contrast(0.86) saturate(1.1) sepia(0.1)", pro: true },
  { id: "chrome", name: "Chrome", css: "contrast(1.12) saturate(0.72) sepia(0.08)", pro: true },
];

export function isFilterId(value: unknown): value is FilterId {
  return typeof value === "string" && FILTERS.some((f) => f.id === value);
}

export function isProFilter(id: FilterId): boolean {
  return FILTERS.find((f) => f.id === id)?.pro ?? false;
}

export function filterCss(id: FilterId): string {
  return FILTERS.find((f) => f.id === id)?.css ?? "none";
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

function grain(i: number): number {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h & 0xff) / 255 - 0.5) * 2;
}

const GRAIN: Partial<Record<FilterId, number>> = { disposable: 14, film35: 10, flash: 6 };
const VIGNETTE: Partial<Record<FilterId, number>> = { disposable: 0.38, film35: 0.22, flash: 0.45, digicam: 0.12 };

export function applyFilter(data: Uint8ClampedArray, filter: FilterId, width = 0): void {
  if (filter === "none") return;
  const pixels = data.length / 4;
  const height = width > 0 ? pixels / width : 0;
  const grainAmount = GRAIN[filter] ?? 0;
  const vignette = width > 0 ? (VIGNETTE[filter] ?? 0) : 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    let nr = r;
    let ng = g;
    let nb = b;

    switch (filter) {
      case "mono": {
        const v = (luma - 128) * 1.12 + 128;
        nr = ng = nb = v;
        break;
      }
      case "noir": {
        const v = (luma - 128) * 1.5 + 122;
        nr = ng = nb = v;
        break;
      }
      case "warm":
        nr = r * 1.08 + 10;
        ng = g * 1.02 + 4;
        nb = b * 0.88;
        break;
      case "sepia":
        nr = luma * 1.07 + 28;
        ng = luma * 0.95 + 12;
        nb = luma * 0.74;
        break;
      case "cool":
        nr = r * 0.9;
        ng = g * 1.0 + 2;
        nb = b * 1.1 + 10;
        break;
      case "faded":
        nr = ((r + luma) / 2) * 0.86 + 30;
        ng = ((g + luma) / 2) * 0.86 + 28;
        nb = ((b + luma) / 2) * 0.86 + 34;
        break;
      case "vivid":
        nr = ((luma + (r - luma) * 1.5) - 128) * 1.08 + 128;
        ng = ((luma + (g - luma) * 1.5) - 128) * 1.08 + 128;
        nb = ((luma + (b - luma) * 1.5) - 128) * 1.08 + 128;
        break;
      case "rose":
        nr = r * 1.08 + 12;
        ng = g * 0.96 + 4;
        nb = b * 1.02 + 10;
        break;
      case "cinema": {
        const t = luma / 255;
        nr = ((r * (0.9 + 0.2 * t)) - 128) * 1.12 + 128;
        ng = ((g * (0.98 + 0.04 * t)) - 128) * 1.12 + 128;
        nb = ((b * (1.12 - 0.24 * t) + (1 - t) * 12) - 128) * 1.12 + 128;
        break;
      }
      case "digicam":
        nr = (r * 0.97 - 128) * 1.16 + 136;
        ng = (g * 1.0 - 128) * 1.16 + 136;
        nb = (b * 1.08 + 6 - 128) * 1.16 + 136;
        break;
      case "flash": {
        const lift = luma > 150 ? (luma - 150) * 0.35 : 0;
        nr = (r - 128) * 1.32 + 134 + lift;
        ng = (g - 128) * 1.32 + 132 + lift;
        nb = (b - 128) * 1.32 + 136 + lift;
        break;
      }
      case "disposable":
        nr = (r * 1.08 + 18 - 128) * 0.94 + 132;
        ng = (g * 1.02 + 10 - 128) * 0.94 + 130;
        nb = (b * 0.86 + 4 - 128) * 0.94 + 128;
        break;
      case "film35": {
        const t = luma / 255;
        nr = r * (0.94 + 0.12 * t) + 6;
        ng = g * 0.98 + (1 - t) * 10;
        nb = b * (0.92 - 0.06 * t) + (1 - t) * 8;
        break;
      }
      case "glow":
        nr = (r - 128) * 0.86 + 128 + 22;
        ng = (g - 128) * 0.86 + 128 + 14;
        nb = (b - 128) * 0.86 + 128 + 16;
        break;
      case "chrome":
        nr = ((luma + (r - luma) * 0.72) - 128) * 1.12 + 130;
        ng = ((luma + (g - luma) * 0.72) - 128) * 1.12 + 128;
        nb = ((luma + (b - luma) * 0.72) - 128) * 1.12 + 122;
        break;
    }
    if (grainAmount) {
      const n = grain(i >> 2) * grainAmount;
      nr += n;
      ng += n;
      nb += n;
    }
    if (vignette) {
      const p = i >> 2;
      const dx = (p % width) / width - 0.5;
      const dy = Math.floor(p / width) / height - 0.5;
      const fall = 1 - vignette * Math.min(1, (dx * dx + dy * dy) * 2.2);
      nr *= fall;
      ng *= fall;
      nb *= fall;
    }
    data[i] = clamp255(nr);
    data[i + 1] = clamp255(ng);
    data[i + 2] = clamp255(nb);
  }
}
