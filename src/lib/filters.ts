/**
 * Photo looks, applied pixel by pixel. We do this by hand rather than with
 * canvas `filter` because Safari's canvas filter support has been patchy,
 * and both people in a shared booth must get identical results.
 */

export type FilterId = "none" | "mono" | "warm" | "sepia" | "cool" | "faded";

export interface FilterDef {
  id: FilterId;
  name: string;
}

export const FILTERS: readonly FilterDef[] = [
  { id: "none", name: "Natural" },
  { id: "mono", name: "Black & white" },
  { id: "warm", name: "Golden hour" },
  { id: "sepia", name: "Old letter" },
  { id: "cool", name: "Blue hour" },
  { id: "faded", name: "Faded film" },
];

export function isFilterId(value: unknown): value is FilterId {
  return typeof value === "string" && FILTERS.some((f) => f.id === value);
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Mutates RGBA pixel data in place. Alpha is left untouched. */
export function applyFilter(data: Uint8ClampedArray, filter: FilterId): void {
  if (filter === "none") return;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    // Rec. 601 luma: how bright the pixel looks to people.
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    let nr = r;
    let ng = g;
    let nb = b;

    switch (filter) {
      case "mono": {
        // A touch of contrast so black and white doesn't look flat.
        const v = (luma - 128) * 1.12 + 128;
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
        // Lift the blacks and pull saturation halfway to grey.
        nr = (r + luma) / 2 * 0.86 + 30;
        ng = (g + luma) / 2 * 0.86 + 28;
        nb = (b + luma) / 2 * 0.86 + 34;
        break;
    }
    data[i] = clamp255(nr);
    data[i + 1] = clamp255(ng);
    data[i + 2] = clamp255(nb);
  }
}
