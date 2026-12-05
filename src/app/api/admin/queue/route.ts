import { isAdminRequest } from "@/server/auth";
import { deps } from "@/server/deps";
import { listPending } from "@/server/gallery";
import { handle, HttpError, json } from "@/server/http";

export const GET = handle(async () => {
  if (!(await isAdminRequest())) throw new HttpError(401, "Please sign in.");
  return json({ items: await listPending(deps()) });
});
