import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { deps } from "@/server/deps";
import { captionHeader, guardMutation, handle, json, readBytes } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { createStrip, toPublic } from "@/server/strips";
import { currentUserId } from "@/server/user";
import { captionSchema } from "@/server/validation";

/**
 * Hosts a finished strip for a QR code / short link.
 * Signed in: saved to the album with no expiry. Guest: deleted after 24 hours.
 */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.gallerySubmit);
  const caption = captionHeader(req, captionSchema);
  const owner = await currentUserId();
  const { record, deleteKey } = await createStrip(deps(), await readBytes(req, MAX_UPLOAD_BYTES), { owner, caption });
  return json({ ...toPublic(record), deleteKey }, { status: 201 });
});
