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
  await deleteStrip(deps(), id, { userId: await currentUserId(), deleteKey: req.headers.get("x-delete-key") });
  return json({ deleted: true });
});
