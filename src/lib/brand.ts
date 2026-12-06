const STRIP_W = 11;
const GAP = 3;
const PAD = 1.3;
const WINDOW_H = 5.6;
const WINDOW_GAP = 1;
const FOOTER = 4.4;
const STRIP_H = PAD + WINDOW_H * 3 + WINDOW_GAP * 2 + FOOTER;
const STEP = WINDOW_H + WINDOW_GAP;
const LEFT_X = (32 - STRIP_W * 2 - GAP) / 2;
const TOP_Y = (32 - STRIP_H - STEP) / 2;

function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const f = (n: number) => Number(n.toFixed(2));
  return [
    `M${f(x + r)} ${f(y)}`,
    `H${f(x + w - r)}`,
    `A${r} ${r} 0 0 1 ${f(x + w)} ${f(y + r)}`,
    `V${f(y + h - r)}`,
    `A${r} ${r} 0 0 1 ${f(x + w - r)} ${f(y + h)}`,
    `H${f(x + r)}`,
    `A${r} ${r} 0 0 1 ${f(x)} ${f(y + h - r)}`,
    `V${f(y + r)}`,
    `A${r} ${r} 0 0 1 ${f(x + r)} ${f(y)}`,
    "Z",
  ].join("");
}

function strip(x: number, y: number): string {
  const parts = [roundedRect(x, y, STRIP_W, STRIP_H, 1.6)];
  for (let i = 0; i < 3; i++) {
    parts.push(roundedRect(x + PAD, y + PAD + i * STEP, STRIP_W - PAD * 2, WINDOW_H, 0.6));
  }
  return parts.join("");
}

export const LOGO_LEFT = strip(LEFT_X, TOP_Y);
export const LOGO_RIGHT = strip(LEFT_X + STRIP_W + GAP, TOP_Y + STEP);
export const LOGO_TILT = { left: { deg: 5, cx: LEFT_X + STRIP_W / 2, cy: TOP_Y + STRIP_H / 2 }, right: { deg: -4, cx: LEFT_X + STRIP_W * 1.5 + GAP, cy: TOP_Y + STEP + STRIP_H / 2 } };
export const LOGO_PATH = LOGO_LEFT + LOGO_RIGHT;

function logoBody(fill: string): string {
  const { left, right } = LOGO_TILT;
  return `<path fill="${fill}" fill-rule="evenodd" transform="rotate(${left.deg} ${left.cx} ${left.cy})" d="${LOGO_LEFT}"/><path fill="${fill}" fill-rule="evenodd" transform="rotate(${right.deg} ${right.cx} ${right.cy})" d="${LOGO_RIGHT}"/>`;
}

export const BRAND = {
  ink: "#1c1c1c",
  paper: "#f6f3ee",
};

export function logoSvg({ size, fg, bg, pad = 0.16, radius = 0.22 }: { size: number; fg: string; bg: string | null; pad?: number; radius?: number }): string {
  const scale = (1 - pad * 2) * (size / 32);
  const offset = size * pad;
  const back = bg ? `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${back}<g transform="translate(${offset} ${offset}) scale(${scale})">${logoBody(fg)}</g></svg>`;
}

export function logoDataUrl(opts: Parameters<typeof logoSvg>[0]): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(logoSvg(opts))}`;
}
