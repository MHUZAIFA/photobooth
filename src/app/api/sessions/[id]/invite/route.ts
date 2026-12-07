import { audit } from "@/server/audit";
import { deps, requireId, viewer } from "@/server/deps";
import { accessKey, guardMutation, handle, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { renewGuestKey, requireSession } from "@/server/sessions";

type Ctx = { params: Promise<{ id: string }> };

/** A new invite link for the creator. The old link stops working. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  const d = deps();
  const who = await viewer();
  const session = await requireSession(d, requireId((await params).id), accessKey(req), who);
  const guestToken = await renewGuestKey(d, session);
  await audit(d.kv, { category: "content", action: "booth.link-renewed", user: who.userId, target: session.meta.id });
  return json({ guestToken });
});
