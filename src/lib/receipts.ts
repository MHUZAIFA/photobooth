import { storage } from "./client/storage";

/** Gallery manage tokens, remembered on this device so people can withdraw later. */
export interface StoredReceipt {
  entryId: string;
  manageToken: string;
  savedAt: number;
}

const KEY = "sbs-gallery-receipts";
const KEEP = 50;

export function loadReceipts(): StoredReceipt[] {
  const parsed = storage.readJson<unknown>(KEY, []);
  return Array.isArray(parsed) ? (parsed as StoredReceipt[]) : [];
}

export function saveReceipt(r: Omit<StoredReceipt, "savedAt">) {
  const list = loadReceipts().filter((x) => x.entryId !== r.entryId);
  storage.writeJson(KEY, [{ ...r, savedAt: Date.now() }, ...list].slice(0, KEEP));
}

export function removeReceipt(entryId: string) {
  storage.writeJson(KEY, loadReceipts().filter((x) => x.entryId !== entryId));
}

export function manageLink(origin: string, entryId: string, token: string) {
  return `${origin}/gallery/mine#e=${encodeURIComponent(entryId)}&t=${encodeURIComponent(token)}`;
}
