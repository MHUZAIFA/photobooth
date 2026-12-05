import { isAdminRequest } from "@/server/auth";
import { deps, imageResponse, requireId } from "@/server/deps";
import { getEntry, manageRole } from "@/server/gallery";
import { bearerToken, enforceLimit, handle, HttpError } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Approved strips are public. Anything not yet approved can only be seen by
 * the people in it (manage token) or the moderator.
 */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const d = deps();
  const entry = await getEntry(d, requireId((await params).id));
  if (!entry) throw new HttpError(404, "Not found.");
  const isPublic = entry.status === "approved";
  if (!isPublic && !manageRole(entry, bearerToken(req)) && !(await isAdminRequest())) {
    throw new HttpError(404, "Not found.");
  }
  const file = await d.blob.read(entry.pathname);
  if (!file) throw new HttpError(404, "Not found.");
  // Short public cache so a withdrawn strip disappears from caches within minutes.
  return imageResponse(file.stream, file.size, isPublic ? "public, max-age=300, s-maxage=300" : "private, no-store");
});
