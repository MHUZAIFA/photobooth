import "server-only";
import type Stripe from "stripe";
import { audit } from "./audit";
import type { KV } from "./kv";
import type { LicenseRecord } from "./license";

export function paymentCompleted(kv: KV, session: Stripe.Checkout.Session, userId: string | null, via: "webhook" | "redirect") {
  return (record: LicenseRecord) =>
    audit(kv, {
      category: "payment",
      action: "payment.completed",
      ...(userId ? { user: userId } : { actor: "stripe" }),
      target: session.id,
      detail: {
        paymentIntent: record.paymentIntentId,
        amount: session.amount_total,
        currency: session.currency,
        buyerEmail: session.customer_details?.email ?? null,
        country: session.customer_details?.address?.country ?? null,
        via,
      },
    });
}
