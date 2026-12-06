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

/** Resolution for hosted copies: sharp on a phone, light to upload. */
const HOSTED_PPI = 200;

/** A fingerprint of everything that changes how the strip looks, so an unchanged strip isn't uploaded twice. */
export function stripSignature(state: BoothState, watermark: boolean): string {
  return JSON.stringify([state.layoutId, state.settings, state.slots.map((s) => (s ? [s.url, s.crop] : null)), watermark]);
}

/**
 * Uploads the finished strip so it can open from a QR code or link.
 * Signed in: it goes into the album and stays. Guest: it's deleted after 24 hours.
 */
export async function hostStrip(state: BoothState, watermark: boolean): Promise<HostedStrip> {
  const jpeg = await canvasToBlob(await renderStripCanvas(state, { ppi: HOSTED_PPI, watermark }), "image/jpeg", 0.88);
  const body = await stripApi.host(jpeg, state.settings.caption);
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
