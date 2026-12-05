import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { deps } from "@/server/deps";
import { listApproved, submitTogether } from "@/server/gallery";
import { assertSameOrigin, enforceLimit, handle, HttpError, json, readBytes } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { captionSchema } from "@/server/validation";

const PAGE_SIZE = 24;

export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  const offset = Math.max(0, Math.min(10_000, Number(new URL(req.url).searchParams.get("offset")) || 0));
  const page = await listApproved(deps(), offset, PAGE_SIZE);
  return json({ ...page, offset, pageSize: PAGE_SIZE });
});

/**
 * Submits a strip made on one device. The submitter must tick that everyone
 * pictured agreed; that arrives as an explicit header rather than a default.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.gallerySubmit);
  if (req.headers.get("x-gallery-consent") !== "everyone-agreed") throw new HttpError(400, "Consent is required.");
  let rawCaption = "";
  try {
    rawCaption = decodeURIComponent(req.headers.get("x-caption") ?? "");
  } catch {
    throw new HttpError(400, "That caption couldn't be read.");
  }
  const caption = captionSchema.parse(rawCaption);
  const receipt = await submitTogether(deps(), await readBytes(req, MAX_UPLOAD_BYTES), caption);
  return json(receipt, { status: 201 });
});
