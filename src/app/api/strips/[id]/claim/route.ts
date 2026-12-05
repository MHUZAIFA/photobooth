import { deps, requireId } from "@/server/deps";
import { assertSameOrigin, handle, HttpError, json } from "@/server/http";
import { claimStrip, toPublic } from "@/server/strips";
import { currentUserId } from "@/server/user";

type Ctx = { params: Promise<{ id: string }> };

/** Keeps a 24-hour guest copy forever by moving it into the signed-in person's album. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  const userId = await currentUserId();
  if (!userId) throw new HttpError(401, "Sign in to keep this strip.");
  const r = await claimStrip(deps(), requireId((await params).id), userId, req.headers.get("x-delete-key"));
  return json(toPublic(r));
});
