import { stripApi } from "@/lib/client/api";
import { rememberCopy } from "./boothStore";
import { canvasToBlob, renderStripCanvas } from "./exportStrip";
import type { BoothState } from "./state";

export interface HostedStrip {
  id: string;
  url: string;
  expiresAt: number | null;
  saved: boolean;
  deleteKey: string | null;
  albumFull: boolean;
}

const photoHashes = new WeakMap<Blob, Promise<string>>();

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

function photoHash(blob: Blob): Promise<string> {
  let h = photoHashes.get(blob);
  if (!h) {
    h = blob
      .arrayBuffer()
      .then((b) => crypto.subtle.digest("SHA-256", b))
      .then(hex);
    photoHashes.set(blob, h);
  }
  return h;
}

/**
 * A fingerprint of the strip's photos, in order. The same photos are the same strip,
 * however the frame, caption or layout change, so saving an edit replaces the earlier copy.
 */
export async function stripSource(state: BoothState): Promise<string> {
  const parts = await Promise.all(state.slots.map((s) => (s ? photoHash(s.blob) : Promise.resolve("-"))));
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("|"))));
}

/** Resolution for hosted copies: sharp on a phone, light to upload. */
const HOSTED_PPI = 200;

/** A fingerprint of everything that changes how the strip looks, so an unchanged strip isn't uploaded twice. */
export function stripSignature(state: BoothState, watermark: boolean): string {
  return JSON.stringify([state.layoutId, state.settings, state.slots.map((s) => (s ? [s.url, s.crop] : null)), watermark]);
}

/**
 * Uploads the finished strip so it can open from a QR code or link.
 * Signed in: it goes into the album and stays. Guest: it's deleted after 24 hours.
 * An earlier upload of the same strip (before an edit) is replaced, not kept alongside.
 * A shared booth's strip is one album entry however its photos change, so saving
 * before the other person adds theirs and again after leaves one strip.
 */
export async function hostStrip(state: BoothState, watermark: boolean, previous?: HostedStrip | null, booth?: string): Promise<HostedStrip> {
  const jpeg = await canvasToBlob(await renderStripCanvas(state, { ppi: HOSTED_PPI, watermark }), "image/jpeg", 0.88);
  const body = await stripApi.host(jpeg, state.settings.caption, {
    replaces: previous ? { id: previous.id, deleteKey: previous.deleteKey } : undefined,
    source: booth ? hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`booth:${booth}`))) : await stripSource(state),
    booth,
  });
  if (body.deleteKey) rememberCopy(body.id, body.deleteKey);
  return {
    id: body.id,
    url: `${window.location.origin}/c/${body.id}`,
    expiresAt: body.expiresAt,
    saved: body.saved,
    deleteKey: body.deleteKey,
    albumFull: body.albumFull,
  };
}
