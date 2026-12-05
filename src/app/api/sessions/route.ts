import { isProRequest } from "@/server/auth";
import { deps } from "@/server/deps";
import { assertSameOrigin, enforceLimit, handle, HttpError, json, readJson } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { createSession } from "@/server/sessions";
import { createSessionSchema } from "@/server/validation";

/** Opens a shared booth. Returns two secret tokens: one for the creator, one for the friend's link. */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.createSession);
  const parsed = createSessionSchema.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, "That booth setup isn't valid.");
  const result = await createSession(deps(), parsed.data, await isProRequest());
  return json(result, { status: 201 });
});
