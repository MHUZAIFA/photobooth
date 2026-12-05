import { isAdminRequest } from "@/server/auth";
import { recentFeedback } from "@/server/feedback";
import { handle, HttpError, json } from "@/server/http";
import { getKV } from "@/server/kv";

export const GET = handle(async () => {
  if (!(await isAdminRequest())) throw new HttpError(401, "Please sign in.");
  return json({ items: await recentFeedback(getKV()) });
});
