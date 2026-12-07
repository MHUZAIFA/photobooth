import type { StripSettings } from "@/lib/api-types";
import type { Crop } from "@/lib/geometry";
import { getLayout } from "@/lib/layouts";
import { normalizeSettings } from "@/lib/settings";
import type { BoothState } from "./state";

/**
 * Signing in with Google and the like leaves the site, and photos only live in
 * the page's memory. Just before sign-in the strip is kept in this browser's
 * IndexedDB, then brought back when the person returns, and deleted.
 */
interface HandoffSlot {
  blob: Blob;
  width: number;
  height: number;
  crop: Crop;
}

interface Handoff {
  layoutId: string;
  settings: StripSettings;
  active: number;
  slots: (HandoffSlot | null)[];
  savedAt: number;
}

const DB = "sbs-handoff";
const STORE = "strip";
const KEY = "pending";
/** Long enough to finish signing in, short enough that an abandoned strip doesn't come back days later. */
const MAX_AGE_MS = 60 * 60 * 1000;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function keepForSignIn(state: BoothState): Promise<boolean> {
  const handoff: Handoff = {
    layoutId: state.layoutId,
    settings: state.settings,
    active: state.active,
    slots: state.slots.map((s) => (s ? { blob: s.blob, width: s.width, height: s.height, crop: s.crop } : null)),
    savedAt: Date.now(),
  };
  try {
    await run("readwrite", (s) => s.put(handoff, KEY));
    return true;
  } catch {
    return false;
  }
}

export async function forgetHandoff(): Promise<void> {
  await run("readwrite", (s) => s.delete(KEY)).catch(() => undefined);
}

/** The strip kept before sign-in, if there is a recent one. It's removed either way. */
export async function takeHandoff(): Promise<BoothState | null> {
  let h: Handoff | undefined;
  try {
    h = await run<Handoff | undefined>("readonly", (s) => s.get(KEY));
  } catch {
    return null;
  }
  if (!h) return null;
  await forgetHandoff();
  if (Date.now() - h.savedAt > MAX_AGE_MS) return null;
  const layout = getLayout(h.layoutId);
  return {
    layoutId: layout.id,
    settings: normalizeSettings(h.settings, layout),
    active: Math.min(h.active, layout.cells.length - 1),
    slots: layout.cells.map((_, i) => {
      const s = h.slots[i];
      return s ? { url: URL.createObjectURL(s.blob), width: s.width, height: s.height, crop: s.crop, version: null, blob: s.blob } : null;
    }),
  };
}
