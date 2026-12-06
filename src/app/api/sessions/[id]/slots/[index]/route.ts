import { after } from "next/server";
import { normalizeCrop } from "@/lib/geometry";
import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { announceProgress } from "@/server/boothNews";
import { deps, imageResponse, requireId, viewer } from "@/server/deps";
import { bearerToken, enforceLimit, guardMutation, handle, HttpError, json, readBody, readBytes } from "@/server/http";
import { deliver, siteOrigin } from "@/server/notify";
import { LIMITS } from "@/server/ratelimit";
import { clearSlot, putSlotPhoto, readSlot, requireSession, setSlotCrop } from "@/server/sessions";
import { cropSchema, slotIndexSchema } from "@/server/validation";

type Ctx = { params: Promise<{ id: string; index: string }> };

async function resolve(req: Request, ctx: Ctx) {
  const { id, index } = await ctx.params;
  const parsedIndex = slotIndexSchema.safeParse(index);
  if (!parsedIndex.success) throw new HttpError(404, "Not found.");
  const d = deps();
  const session = await requireSession(d, requireId(id), bearerToken(req), await viewer());
  return { d, session, index: parsedIndex.data };
}

/** Streams the photo back to either person in the booth. Never cached by shared caches. */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const { d, session, index } = await resolve(req, ctx);
  const file = await readSlot(d, session, index);
  return imageResponse(file.stream, file.size, "private, max-age=3600, immutable");
});

/** Uploads a JPEG the browser already resized. We check it's a JPEG and store it as-is. */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  await guardMutation(req, LIMITS.upload);
  const { d, session, index } = await resolve(req, ctx);
  const slot = await putSlotPhoto(d, session, index, await readBytes(req, MAX_UPLOAD_BYTES));
  const send = deliver(d.kv, siteOrigin(req));
  after(() => announceProgress(d, session.meta.id, session.role, send));
  return json({ index, version: slot.version, crop: normalizeCrop(slot.crop) }, { status: 201 });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  await guardMutation(req, LIMITS.upload);
  const { d, session, index } = await resolve(req, ctx);
  await setSlotCrop(d, session, index, await readBody(req, cropSchema, "That crop isn't valid."));
  return json({ ok: true });
});

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  await guardMutation(req, LIMITS.upload);
  const { d, session, index } = await resolve(req, ctx);
  await clearSlot(d, session, index);
  return json({ ok: true });
});
