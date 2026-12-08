import { requireAdmin } from "@/server/auth";
import { handle, json } from "@/server/http";
import { buildInsights } from "@/server/insights";
import { getKV } from "@/server/kv";

const RANGES = new Set([7, 30, 90]);

export const GET = handle(async (req: Request) => {
  await requireAdmin(req);
  const asked = Number(new URL(req.url).searchParams.get("days"));
  const days = RANGES.has(asked) ? asked : 30;
  return json(await buildInsights(getKV(), days));
});
