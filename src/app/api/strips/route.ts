import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { audit } from "@/server/audit";
import { deps } from "@/server/deps";
import { captionHeader, guardMutation, handle, json, readBytes } from "@/server/http";
import { isProRequest } from "@/server/auth";
import { LIMITS } from "@/server/ratelimit";
import { isBoothCreator } from "@/server/sessions";
import { createStrip, toPublic } from "@/server/strips";
import { currentUserId } from "@/server/user";
import { captionSchema } from "@/server/validation";

/**
 * Hosts a finished strip for a QR code / short link.
 * Signed in: saved to the album with no expiry (free albums hold a few; then it's kept 24 hours).
 * Guest: deleted after 24 hours.
 */
const ID = /^[A-Za-z0-9_-]{8,64}$/;
const SOURCE = /^[a-f0-9]{64}$/;

export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.gallerySubmit);
  const caption = captionHeader(req, captionSchema);
  const owner = await currentUserId();
  const isPro = owner ? await isProRequest() : false;
  const replacesId = req.headers.get("x-replaces");
  const replaces = replacesId && ID.test(replacesId) ? { id: replacesId, deleteKey: req.headers.get("x-delete-key") || null } : undefined;
  const sourceHeader = req.headers.get("x-source");
  const source = sourceHeader && SOURCE.test(sourceHeader) ? sourceHeader : undefined;
  const d = deps();
  const boothHeader = req.headers.get("x-booth");
  const boothId = owner && boothHeader && ID.test(boothHeader) && (await isBoothCreator(d, boothHeader, owner)) ? boothHeader : undefined;
  const { record, deleteKey, albumFull } = await createStrip(d, await readBytes(req, MAX_UPLOAD_BYTES), { owner, caption, isPro, replaces, source, boothId });
  await audit(d.kv, {
    category: "content",
    action: replaces?.id === record.id ? "strip.updated" : "strip.saved",
    user: owner,
    target: record.id,
    detail: { inAlbum: record.owner !== null, albumFull },
  });
  return json({ ...toPublic(record), deleteKey, albumFull }, { status: 201 });
});
