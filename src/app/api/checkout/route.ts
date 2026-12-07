import { audit } from "@/server/audit";
import { getKV } from "@/server/kv";
import { parsePriceLabel, PRO_PRICE } from "@/lib/pricing";
import { currentUserId } from "@/server/user";
import { appOrigin, guardMutation, handle, HttpError, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { getStripe, PRO_PRODUCT_TAG } from "@/server/stripe";

/** Starts a Stripe Checkout for the one-time Pro unlock. Card details never touch our servers. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.checkout);
  const price = parsePriceLabel(PRO_PRICE);
  if (!price) throw new HttpError(503, "Payments aren't set up yet. Please check back soon.");
  const origin = appOrigin(req);
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: { currency: price.currency, unit_amount: price.cents, product_data: { name: "Side by Side Pro" } },
        quantity: 1,
      },
    ],
    allow_promotion_codes: true,
    metadata: { product: PRO_PRODUCT_TAG },
    payment_intent_data: { metadata: { product: PRO_PRODUCT_TAG } },
    success_url: `${origin}/api/pro/claim?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pro?cancelled=1`,
    custom_text: { submit: { message: "One-time payment. All sales are final and there are no refunds." } },
  });
  if (!session.url) throw new HttpError(502, "Stripe didn't return a checkout page.");
  await audit(getKV(), { category: "payment", action: "checkout.started", user: await currentUserId(), target: session.id });
  return json({ url: session.url });
});
