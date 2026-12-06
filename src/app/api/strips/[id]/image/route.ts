import { deps, imageResponse, requireId } from "@/server/deps";
import { enforceLimit, handle, HttpError } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { forgetLostStrip, getStrip } from "@/server/strips";

type Ctx = { params: Promise<{ id: string }> };

/** Anyone with the (unguessable) link can see the strip, like a booth's QR download page. */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const d = deps();
  const r = await getStrip(d, requireId((await params).id));
  if (!r) throw new HttpError(404, "Not found.");
  const file = await d.blob.read(r.pathname);
  if (!file) {
    await forgetLostStrip(d, r);
    throw new HttpError(404, "Not found.");
  }
  return imageResponse(file.stream, file.size, "private, max-age=300");
});
