import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Constant-time string comparison, so response timing can't leak a secret. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    // Still do the work so timing doesn't reveal the length mismatch.
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

/** We only ever store a hash of a bearer token, never the token itself. */
export function tokenMatchesHash(token: string | null | undefined, hash: string | null | undefined): boolean {
  if (!token || !hash) return false;
  return safeEqual(sha256Hex(token), hash);
}

function hmac(data: string, secret: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

/** Compact signed token: base64url(JSON).signature. Not encrypted, so never put secrets inside. */
export function signPayload(payload: Record<string, unknown>, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(body, secret)}`;
}

export function verifyPayload<T extends Record<string, unknown>>(token: string | null | undefined, secret: string): T | null {
  if (!token || token.length > 2048) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!safeEqual(sig, hmac(body, secret))) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const exp = (parsed as { exp?: unknown }).exp;
    if (typeof exp === "number" && exp < Date.now()) return null;
    return parsed as T;
  } catch {
    return null;
  }
}
