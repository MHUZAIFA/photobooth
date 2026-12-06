import { storage } from "@/lib/client/storage";
import type { Role } from "@/lib/layouts";

/** Shared booth credentials, kept only on this device. */
export interface StoredBooth {
  token: string;
  role: Role;
  /** Only the creator keeps the friend's link, so they can send it again. */
  guestToken?: string;
  galleryToken?: string;
}

const boothKey = (id: string) => `sbs-booth:${id}`;
const COPIES_KEY = "sbs-copies";

export const saveBooth = (id: string, data: StoredBooth) => storage.writeJson(boothKey(id), data);
export const loadBooth = (id: string) => storage.readJson<StoredBooth | null>(boothKey(id), null);
export const forgetBooth = (id: string) => storage.remove(boothKey(id));

/** Tokens travel in the URL fragment (#k=...), which browsers never send to servers or in referrers. */
export function guestLink(origin: string, id: string, guestToken: string) {
  return `${origin}/s/${id}#k=${encodeURIComponent(guestToken)}`;
}

/** Guests keep their delete keys on this device, so they can remove a copy early or save it after signing in. */
export function rememberCopy(id: string, deleteKey: string) {
  storage.writeJson(COPIES_KEY, { ...storage.readJson<Record<string, string>>(COPIES_KEY, {}), [id]: deleteKey });
}

export function copyDeleteKey(id: string): string | null {
  return storage.readJson<Record<string, string>>(COPIES_KEY, {})[id] ?? null;
}
