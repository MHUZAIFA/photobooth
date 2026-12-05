import { cookies } from "next/headers";
import { getKV } from "@/server/kv";
import { assertSameOrigin, enforceLimit, handle, HttpError, json, readJson } from "@/server/http";
import { getLicense, linkLicenseToUser, PRO_COOKIE, proCookieOptions, signLicenseCookie } from "@/server/license";
import { currentUserId } from "@/server/user";
import { LIMITS } from "@/server/ratelimit";
import { restoreSchema } from "@/server/validation";

/** Unlocks Pro on another device using the restore code shown after purchase. */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.restore);
  const parsed = restoreSchema.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, "Please enter your restore code.");
  const license = await getLicense(getKV(), parsed.data.code);
  if (!license || license.status !== "active") throw new HttpError(404, "We couldn't find an active Pro unlock with that code.");
  (await cookies()).set(PRO_COOKIE, signLicenseCookie(license.code), proCookieOptions);
  const userId = await currentUserId();
  if (userId) await linkLicenseToUser(getKV(), userId, license.code);
  return json({ pro: true });
});

/** Removes Pro from this browser only (handy on a shared computer). */
export const DELETE = handle(async (req: Request) => {
  assertSameOrigin(req);
  (await cookies()).delete(PRO_COOKIE);
  return json({ pro: false });
});
