import { requireAdmin } from "@/server/auth";
import { handle, json } from "@/server/http";
import { configChecks, liveChecks } from "@/server/setupCheck";

export const GET = handle(async (req: Request) => {
  await requireAdmin(req);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const env = process.env as Record<string, string | undefined>;
  return json({ checks: [...configChecks(env, host), ...(await liveChecks(env))] });
});
