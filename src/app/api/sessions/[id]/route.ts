import { isProRequest } from "@/server/auth";
import { deps, requireId } from "@/server/deps";
import { getEntry, toSessionView } from "@/server/gallery";
import { assertSameOrigin, bearerToken, enforceLimit, handle, HttpError, json, readJson } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { destroySession, markPro, requireSession, toView, updateSettings } from "@/server/sessions";
import { settingsPatchSchema } from "@/server/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const d = deps();
  const session = await requireSession(d, requireId((await params).id), bearerToken(req));
  if (await isProRequest()) await markPro(d, session);
  const entry = session.meta.galleryId ? await getEntry(d, session.meta.galleryId) : null;
  return json(toView(session, entry ? toSessionView(entry) : null));
});

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.upload);
  const d = deps();
  const session = await requireSession(d, requireId((await params).id), bearerToken(req));
  const parsed = settingsPatchSchema.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, "Those settings aren't valid.");
  await updateSettings(d, session, parsed.data, await isProRequest());
  return json(toView(session, null));
});

/** Deletes every photo in the booth immediately. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  const d = deps();
  const session = await requireSession(d, requireId((await params).id), bearerToken(req));
  await destroySession(d, session);
  return json({ deleted: true });
});
