import { audit } from "@/server/audit";
import { deps, requireId } from "@/server/deps";
import { guardMutation, handle, json } from "@/server/http";
import { isProRequest } from "@/server/auth";
import { LIMITS } from "@/server/ratelimit";
import { claimStrip, toPublic } from "@/server/strips";
import { requireUserId } from "@/server/user";

type Ctx = { params: Promise<{ id: string }> };

/** Keeps a 24-hour guest copy forever by moving it into the signed-in person's album. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  const userId = await requireUserId("Sign in to keep this strip.");
  const d = deps();
  const r = await claimStrip(d, requireId((await params).id), userId, req.headers.get("x-delete-key"), await isProRequest());
  await audit(d.kv, { category: "content", action: "strip.claimed", user: userId, target: r.id });
  return json(toPublic(r));
});
