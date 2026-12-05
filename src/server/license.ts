import "server-only";
import { normalizeRestoreCode, restoreCode } from "@/lib/ids";
import { signPayload, verifyPayload } from "./crypto";
import { licenseSecret } from "./env";
import type { KV } from "./kv";

/**
 * Pro is a one-time unlock, no account needed.
 * - Each paid Stripe Checkout gets a restore code (SBS-XXXX-XXXX-XXXX).
 * - The browser keeps a signed, httpOnly cookie holding that code.
 * - On a new device, typing the code sets the cookie again.
 * - A refund marks the code revoked, which switches Pro off everywhere.
 */
export const PRO_COOKIE = "sbs_pro";
export const PRO_COOKIE_MAX_AGE = 400 * 24 * 60 * 60; // the most browsers allow

export interface LicenseRecord {
  code: string;
  checkoutSessionId: string;
  paymentIntentId: string | null;
  createdAt: number;
  status: "active" | "revoked";
}

const byCode = (code: string) => `sbs:lic:code:${code}`;
const bySession = (sid: string) => `sbs:lic:sid:${sid}`;
const byPayment = (pi: string) => `sbs:lic:pi:${pi}`;

/**
 * Creates the licence for a paid checkout, or returns the existing one.
 * Safe to call from both the redirect and the webhook, in any order.
 */
export async function ensureLicense(kv: KV, checkoutSessionId: string, paymentIntentId: string | null): Promise<LicenseRecord> {
  const existingCode = await kv.get(bySession(checkoutSessionId));
  if (existingCode) {
    const rec = await getLicense(kv, existingCode);
    if (rec) return rec;
  }
  // SET NX makes the first caller win if the webhook and redirect race;
  // the loser adopts the winner's code so there is only ever one per payment.
  const candidate = restoreCode();
  const won = await kv.set(bySession(checkoutSessionId), candidate, { nx: true });
  const code = won ? candidate : ((await kv.get(bySession(checkoutSessionId))) ?? candidate);
  if (!won) {
    const rec = await getLicense(kv, code);
    if (rec) return rec;
  }
  const record: LicenseRecord = {
    code,
    checkoutSessionId,
    paymentIntentId,
    createdAt: Date.now(),
    status: "active",
  };
  await kv.set(byCode(code), JSON.stringify(record), { nx: true });
  if (paymentIntentId) await kv.set(byPayment(paymentIntentId), code);
  return record;
}

export async function getLicense(kv: KV, code: string): Promise<LicenseRecord | null> {
  const normalized = normalizeRestoreCode(code);
  if (!normalized) return null;
  const raw = await kv.get(byCode(normalized));
  return raw ? (JSON.parse(raw) as LicenseRecord) : null;
}

export async function revokeByPaymentIntent(kv: KV, paymentIntentId: string): Promise<boolean> {
  const code = await kv.get(byPayment(paymentIntentId));
  if (!code) return false;
  const rec = await getLicense(kv, code);
  if (!rec) return false;
  await kv.set(byCode(code), JSON.stringify({ ...rec, status: "revoked" }));
  return true;
}

const byUser = (userId: string) => `sbs:lic:user:${userId}`;

/** Remembers a signed-in person's Pro, so it follows them to every device they sign in on. */
export async function linkLicenseToUser(kv: KV, userId: string, code: string): Promise<void> {
  await kv.set(byUser(userId), code);
}

export async function licenseForUser(kv: KV, userId: string): Promise<LicenseRecord | null> {
  const code = await kv.get(byUser(userId));
  if (!code) return null;
  const rec = await getLicense(kv, code);
  return rec?.status === "active" ? rec : null;
}

export function signLicenseCookie(code: string): string {
  return signPayload({ code, iat: Date.now() }, licenseSecret());
}

export function readLicenseCookie(value: string | undefined): string | null {
  if (!value) return null;
  const payload = verifyPayload<{ code?: unknown }>(value, licenseSecret());
  return payload && typeof payload.code === "string" ? payload.code : null;
}

/** Signature checks out AND the licence is still active (not refunded). */
export async function activeLicenseFromCookie(kv: KV, cookieValue: string | undefined): Promise<LicenseRecord | null> {
  const code = readLicenseCookie(cookieValue);
  if (!code) return null;
  const rec = await getLicense(kv, code);
  return rec?.status === "active" ? rec : null;
}

export const proCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: PRO_COOKIE_MAX_AGE,
};
