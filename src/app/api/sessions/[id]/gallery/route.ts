import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { deps, imageResponse, requireId } from "@/server/deps";
import { consentFromSession, declineFromSession, getEntry, submitFromSession } from "@/server/gallery";
import { assertSameOrigin, bearerToken, enforceLimit, handle, HttpError, json, readBytes } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { requireSession } from "@/server/sessions";

type Ctx = { params: Promise<{ id: string }> };

async function load(req: Request, ctx: Ctx) {
  const d = deps();
  const session = await requireSession(d, requireId((await ctx.params).id), bearerToken(req));
  return { d, session };
}

/** Lets the other person see exactly which strip they're being asked to share. */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const { d, session } = await load(req, ctx);
  const entry = session.meta.galleryId ? await getEntry(d, session.meta.galleryId) : null;
  if (!entry) throw new HttpError(404, "Nothing has been offered to the gallery.");
  const file = await d.blob.read(entry.pathname);
  if (!file) throw new HttpError(404, "Nothing has been offered to the gallery.");
  return imageResponse(file.stream, file.size, "private, no-store");
});

/** First person offers the finished strip (JPEG body). Requires an explicit consent header. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.gallerySubmit);
  if (req.headers.get("x-gallery-consent") !== "i-agree") throw new HttpError(400, "Consent is required.");
  const { d, session } = await load(req, ctx);
  const receipt = await submitFromSession(d, session, await readBytes(req, MAX_UPLOAD_BYTES));
  return json(receipt, { status: 201 });
});

/** Second person agrees. */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  if (req.headers.get("x-gallery-consent") !== "i-agree") throw new HttpError(400, "Consent is required.");
  const { d, session } = await load(req, ctx);
  return json(await consentFromSession(d, session));
});

/** Either person says no: the strip and its copy are deleted. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { d, session } = await load(req, ctx);
  await declineFromSession(d, session);
  return json({ removed: true });
});
