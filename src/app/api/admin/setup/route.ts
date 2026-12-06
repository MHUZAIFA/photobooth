import { isAdminRequest } from "@/server/auth";
import { handle, HttpError, json } from "@/server/http";
import { configChecks, liveChecks } from "@/server/setupCheck";

export const GET = handle(async (req: Request) => {
  if (!(await isAdminRequest())) throw new HttpError(401, "Please sign in.");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const env = process.env as Record<string, string | undefined>;
  return json({ checks: [...configChecks(env, host), ...(await liveChecks(env))] });
});
