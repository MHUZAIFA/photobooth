import type { StripSettings } from "./api-types";
import { isProFilter } from "./filters";
import { getFrame } from "./frames";
import { getLayout, type LayoutDef, type Role } from "./layouts";
import { DEFAULT_TEXT, textUsesPro, type PhotoLabel } from "./text";

/** Fills in any missing fields (e.g. booths saved before text styling existed) and sizes labels to the layout. */
export function normalizeSettings(input: Partial<StripSettings> & Pick<StripSettings, "frameId" | "filter">, layout: LayoutDef): StripSettings {
  const labels = layout.cells.map((_, i) => input.labels?.[i] ?? null);
  return {
    frameId: input.frameId,
    filter: input.filter,
    caption: input.caption ?? "",
    showDate: input.showDate ?? true,
    text: { ...DEFAULT_TEXT, ...input.text },
    labels,
  };
}

export function settingsUsePro(settings: StripSettings, layoutId: string): boolean {
  return getLayout(layoutId).pro || getFrame(settings.frameId).pro || isProFilter(settings.filter) || textUsesPro(settings.text, settings.labels);
}

/**
 * In a shared booth each person may only label their own squares.
 * Takes `incoming` labels for squares `role` owns and keeps `current` for the rest.
 */
export function mergeLabels(
  layout: LayoutDef,
  current: ReadonlyArray<PhotoLabel | null>,
  incoming: ReadonlyArray<PhotoLabel | null>,
  role: Role,
): (PhotoLabel | null)[] {
  return layout.cells.map((_, i) => (layout.owners[i] === role ? (incoming[i] ?? null) : (current[i] ?? null)));
}
