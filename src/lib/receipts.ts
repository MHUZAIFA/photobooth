/** Gallery manage tokens, remembered on this device so people can withdraw later. */
export interface StoredReceipt {
  entryId: string;
  manageToken: string;
  savedAt: number;
}

const KEY = "sbs-gallery-receipts";

export function loadReceipts(): StoredReceipt[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as StoredReceipt[]) : [];
  } catch {
    return [];
  }
}

export function saveReceipt(r: Omit<StoredReceipt, "savedAt">) {
  const list = loadReceipts().filter((x) => x.entryId !== r.entryId);
  list.unshift({ ...r, savedAt: Date.now() });
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function removeReceipt(entryId: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadReceipts().filter((x) => x.entryId !== entryId)));
  } catch {
    // ignore
  }
}

export function manageLink(origin: string, entryId: string, token: string) {
  return `${origin}/gallery/mine#e=${encodeURIComponent(entryId)}&t=${encodeURIComponent(token)}`;
}
