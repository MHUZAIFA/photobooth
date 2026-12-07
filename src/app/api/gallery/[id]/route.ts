import { audit } from "@/server/audit";
import { deps, requireId } from "@/server/deps";
import { currentUserId } from "@/server/user";
import { removeEntry, requireManaged, toManageView } from "@/server/gallery";
import { bearerToken, enforceLimit, guardMutation, handle, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";

type Ctx = { params: Promise<{ id: string }> };

/** Status for the person holding the private manage link. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const entry = await requireManaged(deps(), requireId((await params).id), bearerToken(req));
  return json(toManageView(entry));
});

/** Withdraw consent: deletes the strip from the gallery and from storage, immediately. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  const d = deps();
  const entry = await requireManaged(d, requireId((await params).id), bearerToken(req));
  await removeEntry(d, entry);
  await audit(d.kv, { category: "content", action: "gallery.withdrawn", user: await currentUserId(), target: entry.id });
  return json({ removed: true });
});
