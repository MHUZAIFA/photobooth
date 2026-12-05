import { isAdminRequest } from "@/server/auth";
import { deps, requireId } from "@/server/deps";
import { review } from "@/server/gallery";
import { assertSameOrigin, handle, HttpError, json, readJson } from "@/server/http";
import { reviewSchema } from "@/server/validation";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  if (!(await isAdminRequest())) throw new HttpError(401, "Please sign in.");
  const parsed = reviewSchema.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, "Choose approve or reject.");
  await review(deps(), requireId((await params).id), parsed.data.decision);
  return json({ ok: true });
});
