import { cookies } from "next/headers";
import { audit } from "@/server/audit";
import { getKV } from "@/server/kv";
import { appOrigin, enforceLimit, handle } from "@/server/http";
import { ensureLicense, linkLicenseToUser, PRO_COOKIE, proCookieOptions, signLicenseCookie } from "@/server/license";
import { LIMITS } from "@/server/ratelimit";
import { currentUserId } from "@/server/user";
import { paymentCompleted } from "@/server/paymentAudit";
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

  const kv = getKV();
  const userId = await currentUserId();
  const license = await ensureLicense(kv, session.id, paymentIntentId(session), paymentCompleted(kv, session, userId, "redirect"));
  if (license.status !== "active") return Response.redirect(`${origin}/pro?error=revoked`, 303);
  (await cookies()).set(PRO_COOKIE, signLicenseCookie(license.code), proCookieOptions);
  if (userId && (await linkLicenseToUser(kv, userId, license.code))) {
    await audit(kv, { category: "account", action: "pro.linked", user: userId, target: license.checkoutSessionId, detail: { via: "purchase" } });
  }
  return Response.redirect(`${origin}/pro/success`, 303);
});
