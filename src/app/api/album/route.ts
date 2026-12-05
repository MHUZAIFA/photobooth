import { deps } from "@/server/deps";
import { handle, HttpError, json } from "@/server/http";
import { listAlbum } from "@/server/strips";
import { currentUserId } from "@/server/user";

export const GET = handle(async () => {
  const userId = await currentUserId();
  if (!userId) throw new HttpError(401, "Sign in to see your album.");
  return json({ items: await listAlbum(deps(), userId) });
});
