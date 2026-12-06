import { requireAdmin } from "@/server/auth";
import { recentFeedback } from "@/server/feedback";
import { handle, json } from "@/server/http";
import { getKV } from "@/server/kv";

export const GET = handle(async (req: Request) => {
  await requireAdmin(req);
  return json({ items: await recentFeedback(getKV()) });
});
