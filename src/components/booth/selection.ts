import type { StripSettings } from "@/lib/api-types";
import { isFilterId } from "@/lib/filters";
import { isFrameId } from "@/lib/frames";
import { getLayout } from "@/lib/layouts";
import { normalizeSettings } from "@/lib/settings";
import { initialBoothState } from "./state";

export type BoothMode = "together" | "apart";

export interface StripSelection {
  layoutId: string;
  settings: StripSettings;
  mode: BoothMode;
}

const SELECTION_KEY = "sbs-strip-selection";
const RESTORE_KEY = "sbs-restore-selection";

export function rememberSelection(s: StripSelection) {
  try {
    localStorage.setItem(SELECTION_KEY, JSON.stringify(s));
  } catch {}
}

export function markSelectionForRestore() {
  try {
    if (localStorage.getItem(SELECTION_KEY)) localStorage.setItem(RESTORE_KEY, "1");
  } catch {}
}

export function takeSelectionToRestore(): StripSelection | null {
  try {
    if (!localStorage.getItem(RESTORE_KEY)) return null;
    localStorage.removeItem(RESTORE_KEY);
    const raw = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? "null") as Partial<StripSelection> | null;
    if (!raw || typeof raw.layoutId !== "string") return null;
    const layout = getLayout(raw.layoutId);
    const base = initialBoothState(layout.id).settings;
    const saved = raw.settings ?? base;
    return {
      layoutId: layout.id,
      settings: normalizeSettings(
        {
          ...saved,
          frameId: isFrameId(saved.frameId) ? saved.frameId : base.frameId,
          filter: isFilterId(saved.filter) ? saved.filter : base.filter,
          caption: typeof saved.caption === "string" ? saved.caption : "",
        },
        layout,
      ),
      mode: raw.mode === "apart" ? "apart" : "together",
    };
  } catch {
    return null;
  }
}
