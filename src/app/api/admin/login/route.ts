import { cookies } from "next/headers";
import { audit } from "@/server/audit";
import { getKV } from "@/server/kv";
import { ADMIN_COOKIE, adminCookieOptions, adminCookieValue, checkAdminPassword } from "@/server/auth";
import { assertSameOrigin, guardMutation, handle, HttpError, json, readJson } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { adminLoginSchema } from "@/server/validation";

export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.adminLogin);
  const parsed = adminLoginSchema.safeParse(await readJson(req));
  if (!parsed.success || !checkAdminPassword(parsed.data.password)) {
    await audit(getKV(), { category: "admin", action: "admin.login_failed", actor: "admin" });
    throw new HttpError(401, "That password didn't work.");
  }
  (await cookies()).set(ADMIN_COOKIE, adminCookieValue(), adminCookieOptions);
  await audit(getKV(), { category: "admin", action: "admin.login", actor: "admin" });
  return json({ ok: true });
});

export const DELETE = handle(async (req: Request) => {
  assertSameOrigin(req);
  (await cookies()).delete(ADMIN_COOKIE);
  await audit(getKV(), { category: "admin", action: "admin.logout", actor: "admin" });
  return json({ ok: true });
});
