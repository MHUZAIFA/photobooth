import { requireAdmin } from "@/server/auth";
import { deps, requireId } from "@/server/deps";
import { review } from "@/server/gallery";
import { assertSameOrigin, handle, json, readBody } from "@/server/http";
import { reviewSchema } from "@/server/validation";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  await requireAdmin(req);
  const { decision } = await readBody(req, reviewSchema, "Choose approve or reject.");
  await review(deps(), requireId((await params).id), decision);
  return json({ ok: true });
});
