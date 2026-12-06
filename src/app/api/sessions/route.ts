import { isProRequest } from "@/server/auth";
import { deps, viewer } from "@/server/deps";
import { guardMutation, handle, json, readBody } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { createSession } from "@/server/sessions";
import { createSessionSchema } from "@/server/validation";

/** Opens a shared booth. Returns two secret tokens: one for the creator, one for the friend's link. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.createSession);
  const input = await readBody(req, createSessionSchema, "That booth setup isn't valid.");
  return json(await createSession(deps(), input, await isProRequest(), await viewer()), { status: 201 });
});
