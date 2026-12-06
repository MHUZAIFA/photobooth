import { cookies } from "next/headers";
import { getKV } from "@/server/kv";
import { appOrigin, enforceLimit, handle } from "@/server/http";
import { ensureLicense, linkLicenseToUser, PRO_COOKIE, proCookieOptions, signLicenseCookie } from "@/server/license";
import { LIMITS } from "@/server/ratelimit";
import { currentUserId } from "@/server/user";
import { getStripe, isPaidProCheckout, paymentIntentId } from "@/server/stripe";

/**
 * Stripe sends people here after paying. We ask Stripe directly whether the
 * checkout was paid (never trusting the URL alone), then set the Pro cookie.
 */
export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.restore);
  const origin = appOrigin(req);
  const sessionId = new URL(req.url).searchParams.get("session_id") ?? "";
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return Response.redirect(`${origin}/pro?error=missing`, 303);

  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (!isPaidProCheckout(session)) return Response.redirect(`${origin}/pro?error=unpaid`, 303);

  const license = await ensureLicense(getKV(), session.id, paymentIntentId(session));
  if (license.status !== "active") return Response.redirect(`${origin}/pro?error=revoked`, 303);
  (await cookies()).set(PRO_COOKIE, signLicenseCookie(license.code), proCookieOptions);
  const userId = await currentUserId();
  if (userId) await linkLicenseToUser(getKV(), userId, license.code);
  return Response.redirect(`${origin}/pro/success`, 303);
});
