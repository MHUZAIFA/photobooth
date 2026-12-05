import { canvasToBlob, renderStripCanvas } from "./exportStrip";
import type { BoothState } from "./state";

export interface HostedStrip {
  id: string;
  url: string;
  expiresAt: number | null;
  saved: boolean;
  deleteKey: string | null;
}

/** Resolution for hosted copies: sharp on a phone, light to upload. */
const HOSTED_PPI = 200;
const COPIES_KEY = "sbs-copies";

/** A fingerprint of everything that changes how the strip looks, so an unchanged strip isn't uploaded twice. */
export function stripSignature(state: BoothState, watermark: boolean): string {
  return JSON.stringify([state.layoutId, state.settings, state.slots.map((s) => (s ? [s.url, s.crop] : null)), watermark]);
}

/**
 * Uploads the finished strip so it can open from a QR code or link.
 * Signed in: it goes into the album and stays. Guest: it's deleted after 24 hours.
 */
export async function hostStrip(state: BoothState, watermark: boolean): Promise<HostedStrip> {
  const canvas = await renderStripCanvas(state, { ppi: HOSTED_PPI, watermark });
  const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.88);
  const res = await fetch("/api/strips", {
    method: "POST",
    headers: { "Content-Type": "image/jpeg", "x-caption": encodeURIComponent(state.settings.caption) },
    body: jpeg,
  });
  const body = (await res.json()) as { id?: string; expiresAt?: number | null; saved?: boolean; deleteKey?: string | null; error?: string };
  if (!res.ok || !body.id) throw new Error(body.error ?? "Couldn't make the digital copy.");
  const hosted: HostedStrip = {
    id: body.id,
    url: `${window.location.origin}/c/${body.id}`,
    expiresAt: body.expiresAt ?? null,
    saved: Boolean(body.saved),
    deleteKey: body.deleteKey ?? null,
  };
  if (hosted.deleteKey) rememberCopy(hosted.id, hosted.deleteKey);
  return hosted;
}

/** Guests keep their delete keys on this device, so they can remove a copy early or save it after signing in. */
export function rememberCopy(id: string, deleteKey: string) {
  try {
    const all = JSON.parse(localStorage.getItem(COPIES_KEY) ?? "{}") as Record<string, string>;
    all[id] = deleteKey;
    localStorage.setItem(COPIES_KEY, JSON.stringify(all));
  } catch {
    // storage blocked: the copy still expires on its own
  }
}

export function copyDeleteKey(id: string): string | null {
  try {
    return (JSON.parse(localStorage.getItem(COPIES_KEY) ?? "{}") as Record<string, string>)[id] ?? null;
  } catch {
    return null;
  }
}
