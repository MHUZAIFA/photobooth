import { requireAdmin } from "@/server/auth";
import { deps } from "@/server/deps";
import { listPending } from "@/server/gallery";
import { handle, json } from "@/server/http";

export const GET = handle(async (req: Request) => {
  await requireAdmin(req);
  return json({ items: await listPending(deps()) });
});
