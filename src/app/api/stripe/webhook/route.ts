import type Stripe from "stripe";
import { env } from "@/server/env";
import { handle, HttpError, json } from "@/server/http";
import { getKV } from "@/server/kv";
import { ensureLicense, revokeByPaymentIntent } from "@/server/license";
import { getStripe, isPaidProCheckout, paymentIntentId } from "@/server/stripe";

/**
 * Stripe webhook. The signature check needs the exact raw body, so we read
 * text and never JSON-parse before verifying.
 */
export const POST = handle(async (req: Request) => {
  if (!env.stripeWebhookSecret) throw new HttpError(503, "Webhook not configured.");
  const signature = req.headers.get("stripe-signature");
  if (!signature) throw new HttpError(400, "Missing signature.");
  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(body, signature, env.stripeWebhookSecret);
  } catch {
    throw new HttpError(400, "Invalid signature.");
  }

  const kv = getKV();
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (isPaidProCheckout(session)) await ensureLicense(kv, session.id, paymentIntentId(session));
      break;
    }
    case "charge.refunded": {
      const charge = event.data.object;
      const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      // `refunded` is only true for a full refund; partial refunds keep Pro.
      if (pi && charge.refunded) await revokeByPaymentIntent(kv, pi);
      break;
    }
    default:
      break;
  }
  return json({ received: true });
});
