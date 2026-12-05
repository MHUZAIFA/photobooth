/**
 * Everything about the words on a strip: the caption, a second line, the date
 * stamp, and short labels placed on individual photos.
 * Shared by the browser (rendering, editing) and the server (validation, Pro checks).
 */

export type TextFontId = "auto" | "serif" | "hand" | "rounded" | "typewriter" | "marker" | "script";
export type TextSize = "sm" | "md" | "lg";
export type DateStyle = "dots" | "long" | "custom";
export type LabelStyle = "bubble" | "tag" | "plain";
/** 3x3 grid inside the photo: 0 = top-left ... 8 = bottom-right. */
export type LabelSpot = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const SUBTITLE_MAX = 40;
export const DATE_CUSTOM_MAX = 24;
export const LABEL_MAX = 24;

export interface TextFontDef {
  id: TextFontId;
  name: string;
  pro: boolean;
  /** CSS variable holding the self-hosted font family. */
  cssVar: string | null;
  weight: number;
}

export const TEXT_FONTS: readonly TextFontDef[] = [
  { id: "auto", name: "Frame's choice", pro: false, cssVar: null, weight: 600 },
  { id: "serif", name: "Serif", pro: false, cssVar: "--font-display", weight: 500 },
  { id: "hand", name: "Handwritten", pro: false, cssVar: "--font-hand", weight: 600 },
  { id: "rounded", name: "Rounded", pro: true, cssVar: "--font-body", weight: 800 },
  { id: "typewriter", name: "Typewriter", pro: true, cssVar: "--font-mono", weight: 500 },
  { id: "marker", name: "Marker", pro: true, cssVar: "--font-marker", weight: 400 },
  { id: "script", name: "Script", pro: true, cssVar: "--font-script", weight: 400 },
];

/** Ink colours people can choose for text. "auto" follows the frame. */
export const TEXT_COLORS: readonly { id: string; name: string }[] = [
  { id: "#2e2420", name: "Espresso" },
  { id: "#ffffff", name: "White" },
  { id: "#c8452f", name: "Tomato" },
  { id: "#d6336c", name: "Raspberry" },
  { id: "#e2a93b", name: "Mustard" },
  { id: "#3f6b3a", name: "Fern" },
  { id: "#2c5d8f", name: "Ink blue" },
  { id: "#6b4bb8", name: "Violet" },
];

export const SIZE_SCALE: Record<TextSize, number> = { sm: 0.8, md: 1, lg: 1.2 };

export interface PhotoLabel {
  text: string;
  style: LabelStyle;
  spot: LabelSpot;
  size: TextSize;
}

export interface TextSettings {
  font: TextFontId;
  /** "auto" or a colour from TEXT_COLORS. */
  color: string;
  size: TextSize;
  subtitle: string;
  dateStyle: DateStyle;
  dateCustom: string;
}

export const DEFAULT_TEXT: TextSettings = {
  font: "auto",
  color: "auto",
  size: "md",
  subtitle: "",
  dateStyle: "dots",
  dateCustom: "",
};

export function getTextFont(id: string | undefined): TextFontDef {
  return TEXT_FONTS.find((f) => f.id === id) ?? TEXT_FONTS[0];
}

export function isTextColor(value: unknown): value is string {
  return value === "auto" || (typeof value === "string" && TEXT_COLORS.some((c) => c.id === value));
}

/** Which text choices need Pro. Labels on photos are Pro, as are extra fonts and colours. */
export function textUsesPro(text: TextSettings, labels: ReadonlyArray<PhotoLabel | null>): boolean {
  return getTextFont(text.font).pro || text.color !== "auto" || labels.some((l) => l && l.text.trim().length > 0);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function formatStripDate(date: Date, style: DateStyle = "dots", custom = ""): string {
  if (style === "custom") return custom.trim();
  if (style === "long") return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd} · ${mm} · ${yy}`;
}

/** Where a label's anchor sits inside a photo, as fractions of its width and height. */
export function spotAnchor(spot: LabelSpot): { x: number; y: number; alignX: -1 | 0 | 1; alignY: -1 | 0 | 1 } {
  const col = spot % 3;
  const row = Math.floor(spot / 3);
  const pick = [0.06, 0.5, 0.94];
  return {
    x: pick[col],
    y: pick[row],
    alignX: (col - 1) as -1 | 0 | 1,
    alignY: (row - 1) as -1 | 0 | 1,
  };
}

/** Strips control characters so text prints cleanly, and trims to a maximum length. */
export function cleanText(value: string, max: number): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}
