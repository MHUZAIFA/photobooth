import { cookies } from "next/headers";
import { ADMIN_COOKIE, adminCookieOptions, adminCookieValue, checkAdminPassword } from "@/server/auth";
import { assertSameOrigin, enforceLimit, handle, HttpError, json, readJson } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { adminLoginSchema } from "@/server/validation";

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.adminLogin);
  const parsed = adminLoginSchema.safeParse(await readJson(req));
  if (!parsed.success || !checkAdminPassword(parsed.data.password)) throw new HttpError(401, "That password didn't work.");
  (await cookies()).set(ADMIN_COOKIE, adminCookieValue(), adminCookieOptions);
  return json({ ok: true });
});

export const DELETE = handle(async (req: Request) => {
  assertSameOrigin(req);
  (await cookies()).delete(ADMIN_COOKIE);
  return json({ ok: true });
});
