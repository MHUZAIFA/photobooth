import { request, jsonBody } from "./request";

export const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function subscribe(): Promise<boolean> {
  const { publicKey } = await request<{ publicKey: string | null }>("/api/push");
  if (!publicKey) return false;
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  await request("/api/push", jsonBody("POST", sub.toJSON()));
  return true;
}

/**
 * Asks once, then keeps this device subscribed for the signed-in account.
 * Falls back to plain in-tab notifications when push isn't available.
 */
export async function enableNotifications(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") return false;
  if (pushSupported()) await subscribe().catch(() => false);
  return true;
}

/** Quietly re-links this device after sign-in, when the person already allowed notifications. */
export async function refreshPush() {
  if (!pushSupported() || Notification.permission !== "granted") return;
  await subscribe().catch(() => undefined);
}
