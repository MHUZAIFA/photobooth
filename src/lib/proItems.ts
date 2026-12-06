import type { StripSettings } from "./api-types";
import { FILTERS } from "./filters";
import { DEFAULT_FRAME_ID, getFrame } from "./frames";
import { getLayout, LAYOUTS } from "./layouts";
import { DEFAULT_TEXT, getTextFont } from "./text";

export type ProItemKind = "layout" | "frame" | "filter" | "font" | "color" | "labels";
export type ProItemStep = "layout" | "frame" | "text";

export interface ProItem {
  kind: ProItemKind;
  title: string;
  step: ProItemStep;
  freeLabel: string;
}

export function freeLayoutFor(layoutId: string): string {
  const current = getLayout(layoutId);
  const free = LAYOUTS.filter((l) => !l.pro);
  return (free.find((l) => l.cells.length === current.cells.length) ?? free[0]).id;
}

export function proItemsUsed(layoutId: string, settings: StripSettings): ProItem[] {
  const items: ProItem[] = [];
  const layout = getLayout(layoutId);
  if (layout.pro) {
    items.push({ kind: "layout", title: `${layout.name} layout`, step: "layout", freeLabel: `Use ${getLayout(freeLayoutFor(layoutId)).name}` });
  }
  const frame = getFrame(settings.frameId);
  if (frame.pro) items.push({ kind: "frame", title: `${frame.name} frame`, step: "frame", freeLabel: `Use ${getFrame(DEFAULT_FRAME_ID).name}` });
  const filter = FILTERS.find((f) => f.id === settings.filter);
  if (filter?.pro) items.push({ kind: "filter", title: `${filter.name} look`, step: "frame", freeLabel: "Use Natural" });
  const font = getTextFont(settings.text.font);
  if (font.pro) items.push({ kind: "font", title: `${font.name} font`, step: "text", freeLabel: "Use the frame's font" });
  if (settings.text.color !== "auto") items.push({ kind: "color", title: "Custom text colour", step: "text", freeLabel: "Use the frame's colour" });
  const labelCount = settings.labels.filter((l) => l && l.text.trim()).length;
  if (labelCount) items.push({ kind: "labels", title: `Words on ${labelCount} photo${labelCount > 1 ? "s" : ""}`, step: "text", freeLabel: "Remove the words" });
  return items;
}

export function freeSettingsPatch(kind: Exclude<ProItemKind, "layout">, settings: StripSettings): Partial<StripSettings> {
  switch (kind) {
    case "frame":
      return { frameId: DEFAULT_FRAME_ID };
    case "filter":
      return { filter: "none" };
    case "font":
      return { text: { ...settings.text, font: DEFAULT_TEXT.font } };
    case "color":
      return { text: { ...settings.text, color: DEFAULT_TEXT.color } };
    case "labels":
      return { labels: settings.labels.map(() => null) };
  }
}
