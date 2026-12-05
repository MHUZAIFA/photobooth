import type { StripSettings } from "@/lib/api-types";
import { DEFAULT_FRAME_ID, getFrame } from "@/lib/frames";
import { normalizeCrop, type Crop } from "@/lib/geometry";
import { DEFAULT_LAYOUT_ID, getLayout } from "@/lib/layouts";
import { normalizeSettings, settingsUsePro } from "@/lib/settings";
import type { PhotoLabel, TextSettings } from "@/lib/text";

export interface SlotPhoto {
  /** Object URL for the JPEG held in memory on this device. */
  url: string;
  width: number;
  height: number;
  crop: Crop;
  /** Server version in a shared booth; null for local-only photos. */
  version: string | null;
  blob: Blob;
  uploading?: boolean;
}

export interface BoothState {
  layoutId: string;
  settings: StripSettings;
  slots: (SlotPhoto | null)[];
  active: number;
}

export type BoothAction =
  | { type: "layout"; layoutId: string }
  | { type: "settings"; patch: Partial<StripSettings> }
  | { type: "text"; patch: Partial<TextSettings> }
  | { type: "label"; index: number; label: PhotoLabel | null }
  | { type: "photo"; index: number; photo: SlotPhoto | null }
  | { type: "crop"; index: number; crop: Partial<Crop> }
  | { type: "uploading"; index: number; uploading: boolean; version?: string | null }
  | { type: "active"; index: number }
  | { type: "replace"; state: BoothState };

export function initialBoothState(layoutId = DEFAULT_LAYOUT_ID): BoothState {
  const layout = getLayout(layoutId);
  return {
    layoutId: layout.id,
    settings: normalizeSettings({ frameId: DEFAULT_FRAME_ID, filter: getFrame(DEFAULT_FRAME_ID).suggestedFilter }, layout),
    slots: layout.cells.map(() => null),
    active: 0,
  };
}

export function boothReducer(state: BoothState, action: BoothAction): BoothState {
  switch (action.type) {
    case "layout": {
      const layout = getLayout(action.layoutId);
      // Keep photos already taken, in order, as far as the new layout allows.
      const slots = layout.cells.map((_, i) => state.slots[i] ?? null);
      const settings = normalizeSettings(state.settings, layout);
      return { ...state, layoutId: layout.id, slots, settings, active: Math.min(state.active, slots.length - 1) };
    }
    case "settings":
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case "text":
      return { ...state, settings: { ...state.settings, text: { ...state.settings.text, ...action.patch } } };
    case "label": {
      if (action.index < 0 || action.index >= state.settings.labels.length) return state;
      const labels = [...state.settings.labels];
      labels[action.index] = action.label;
      return { ...state, settings: { ...state.settings, labels } };
    }
    case "photo": {
      if (action.index < 0 || action.index >= state.slots.length) return state;
      const slots = [...state.slots];
      slots[action.index] = action.photo;
      return { ...state, slots };
    }
    case "crop": {
      const current = state.slots[action.index];
      if (!current) return state;
      const slots = [...state.slots];
      slots[action.index] = { ...current, crop: normalizeCrop({ ...current.crop, ...action.crop }) };
      return { ...state, slots };
    }
    case "uploading": {
      const current = state.slots[action.index];
      if (!current) return state;
      const slots = [...state.slots];
      slots[action.index] = {
        ...current,
        uploading: action.uploading,
        version: action.version !== undefined ? action.version : current.version,
      };
      return { ...state, slots };
    }
    case "active":
      if (action.index < 0 || action.index >= state.slots.length) return state;
      return { ...state, active: action.index };
    case "replace":
      return action.state;
  }
}

export function filledCount(state: BoothState): number {
  return state.slots.filter(Boolean).length;
}

export function usesPro(state: BoothState): boolean {
  return settingsUsePro(state.settings, state.layoutId);
}
