import { deps } from "@/server/deps";
import { enforceLimit, handle, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { listAlbum } from "@/server/strips";
import { requireUserId } from "@/server/user";

export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  return json({ items: await listAlbum(deps(), await requireUserId("Sign in to see your album.")) });
});
