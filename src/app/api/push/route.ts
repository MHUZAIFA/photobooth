import { audit } from "@/server/audit";
import { getKV } from "@/server/kv";
import { enforceLimit, guardMutation, handle, json, readBody } from "@/server/http";
import { pushPublicKey, removePushSubscription, savePushSubscription } from "@/server/notify";
import { LIMITS } from "@/server/ratelimit";
import { requireUserId } from "@/server/user";
import { pushSubscriptionSchema, pushUnsubscribeSchema } from "@/server/validation";

/** The key browsers need to subscribe. Null when push isn't set up on this site. */
export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  return json({ publicKey: pushPublicKey() });
});

/** Remembers this device for the signed-in account, so booth news reaches it even with the site closed. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.mutate);
  const userId = await requireUserId("Sign in to get notifications.");
  const sub = await readBody(req, pushSubscriptionSchema, "That subscription isn't valid.", 4096);
  await savePushSubscription(getKV(), userId, { endpoint: sub.endpoint, keys: sub.keys });
  await audit(getKV(), { category: "account", action: "alerts.device_added", user: userId, detail: { service: new URL(sub.endpoint).hostname } });
  return json({ ok: true }, { status: 201 });
});

export const DELETE = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.mutate);
  const userId = await requireUserId("Sign in to change notifications.");
  const { endpoint } = await readBody(req, pushUnsubscribeSchema, "That subscription isn't valid.", 2048);
  await removePushSubscription(getKV(), userId, endpoint);
  await audit(getKV(), { category: "account", action: "alerts.device_removed", user: userId });
  return json({ ok: true });
});
