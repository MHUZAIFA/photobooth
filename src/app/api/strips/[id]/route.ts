import { audit } from "@/server/audit";
import { deps, requireId } from "@/server/deps";
import { enforceLimit, guardMutation, handle, HttpError, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { deleteStrip, getStrip, toPublic } from "@/server/strips";
import { currentUserId } from "@/server/user";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const r = await getStrip(deps(), requireId((await params).id));
  if (!r) throw new HttpError(404, "This strip has expired or was deleted.");
  const userId = await currentUserId();
  return json({ ...toPublic(r), mine: r.owner !== null && r.owner === userId });
});

export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  const id = requireId((await params).id);
  const d = deps();
  const userId = await currentUserId();
  await deleteStrip(d, id, { userId, deleteKey: req.headers.get("x-delete-key") });
  await audit(d.kv, { category: "content", action: "strip.deleted", user: userId, target: id });
  return json({ deleted: true });
});
