import type { StripSettings } from "@/lib/api-types";
import { storage } from "@/lib/client/storage";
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
  storage.writeJson(SELECTION_KEY, s);
}

export function markSelectionForRestore() {
  if (storage.read(SELECTION_KEY)) storage.write(RESTORE_KEY, "1");
}

export function takeSelectionToRestore(): StripSelection | null {
  if (!storage.read(RESTORE_KEY)) return null;
  storage.remove(RESTORE_KEY);
  const raw = storage.readJson<Partial<StripSelection> | null>(SELECTION_KEY, null);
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
}
