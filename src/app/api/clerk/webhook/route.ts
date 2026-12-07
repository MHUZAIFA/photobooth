import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { audit, emailOf, rememberEmail } from "@/server/audit";
import { deps } from "@/server/deps";
import { handle, HttpError, json } from "@/server/http";
import { deleteUserData } from "@/server/userData";

/**
 * Clerk tells us about account changes here (user.created, user.updated, user.deleted, signed with CLERK_WEBHOOK_SIGNING_SECRET).
 * Deleting an account deletes everything we keep for it, the same as the Delete my data button.
 */
export const POST = handle(async (req: NextRequest) => {
  if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) throw new HttpError(503, "Webhook not configured.");
  let event: Awaited<ReturnType<typeof verifyWebhook>>;
  try {
    event = await verifyWebhook(req);
  } catch {
    throw new HttpError(400, "Invalid signature.");
  }
  const d = deps();
  if (event.type === "user.deleted" && event.data.id) {
    await deleteUserData(d, event.data.id, "account-deleted");
  } else if (event.type === "user.created" || event.type === "user.updated") {
    const { id, email_addresses, primary_email_address_id } = event.data;
    const email = (email_addresses.find((e) => e.id === primary_email_address_id) ?? email_addresses[0])?.email_address ?? null;
    if (event.type === "user.created") {
      await rememberEmail(d.kv, id, email);
      await audit(d.kv, { category: "account", action: "account.created", actor: "clerk", user: id });
    } else {
      const before = await emailOf(d.kv, id);
      if (email && email !== before) {
        await rememberEmail(d.kv, id, email);
        await audit(d.kv, { category: "account", action: "account.email_changed", actor: "clerk", user: id, detail: { previousEmail: before } });
      }
    }
  }
  return json({ received: true });
});
