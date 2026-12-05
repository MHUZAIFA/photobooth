import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { deps } from "@/server/deps";
import { assertSameOrigin, enforceLimit, handle, HttpError, json, readBytes } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { createStrip, toPublic } from "@/server/strips";
import { currentUserId } from "@/server/user";
import { captionSchema } from "@/server/validation";

/**
 * Hosts a finished strip for a QR code / short link.
 * Signed in: saved to the album with no expiry. Guest: deleted after 24 hours.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.gallerySubmit);
  let rawCaption = "";
  try {
    rawCaption = decodeURIComponent(req.headers.get("x-caption") ?? "");
  } catch {
    throw new HttpError(400, "That caption couldn't be read.");
  }
  const caption = captionSchema.parse(rawCaption);
  const owner = await currentUserId();
  const { record, deleteKey } = await createStrip(deps(), await readBytes(req, MAX_UPLOAD_BYTES), { owner, caption });
  return json({ ...toPublic(record), deleteKey }, { status: 201 });
});
