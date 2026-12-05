import "server-only";
import Stripe from "stripe";
import { env } from "./env";
import { HttpError } from "./http";

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (!env.stripeSecretKey) {
    throw new HttpError(503, "Payments aren't set up yet. Please check back soon.");
  }
  client ??= new Stripe(env.stripeSecretKey, { appInfo: { name: "Side by Side" } });
  return client;
}

/** Marks our checkouts so the webhook ignores anything else on the Stripe account. */
export const PRO_PRODUCT_TAG = "sbs_pro_unlock";

export function isPaidProCheckout(session: Stripe.Checkout.Session): boolean {
  return session.metadata?.product === PRO_PRODUCT_TAG && session.payment_status === "paid";
}

export function paymentIntentId(session: Stripe.Checkout.Session): string | null {
  const pi = session.payment_intent;
  if (!pi) return null;
  return typeof pi === "string" ? pi : pi.id;
}
