import "server-only";
import { unstable_rethrow } from "next/navigation";
import { sha256Hex } from "./crypto";
import { getKV } from "./kv";
import { rateLimit, type LimitRule } from "./ratelimit";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, { ...init, headers: { "Cache-Control": "no-store", ...init.headers } });
}

/** Wraps a route handler so thrown HttpErrors become tidy JSON and anything else a generic 500. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      // Let Next.js's own control-flow signals (e.g. "this route is dynamic") through untouched.
      unstable_rethrow(err);
      if (err instanceof HttpError) return json({ error: err.message }, { status: err.status, headers: err.headers });
      console.error("[api] unexpected error", err instanceof Error ? err.message : err);
      return json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
}

export function bearerToken(req: Request): string | null {
  const h = req.headers.get("authorization");
  if (!h?.startsWith("Bearer ")) return null;
  const t = h.slice(7).trim();
  return t.length > 0 && t.length <= 256 ? t : null;
}

/**
 * A hashed client IP for rate limiting. We hash it so raw IP addresses are
 * never written to the database.
 */
export function clientKey(req: Request): string {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return sha256Hex(`sbs-ip:${ip}`).slice(0, 24);
}

export async function enforceLimit(req: Request, rule: LimitRule): Promise<void> {
  const res = await rateLimit(getKV(), rule, clientKey(req));
  if (!res.ok) {
    throw new HttpError(429, "You're going a little fast. Take a breath and try again in a minute.", {
      "Retry-After": String(res.retryAfter),
    });
  }
}

/** Rejects cross-site form posts and fetches on state-changing routes. */
export function assertSameOrigin(req: Request): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // Non-browser clients (and same-origin GETs) may omit it.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw new HttpError(403, "Cross-site request refused.");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(403, "Cross-site request refused.");
  }
}

export async function readJson(req: Request, maxBytes = 16_384): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request too large.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}

/** Reads a request body into memory with a hard size cap, without trusting Content-Length. */
export async function readBytes(req: Request, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new HttpError(413, "That photo is too large.");
  if (!req.body) throw new HttpError(400, "No photo was sent.");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new HttpError(413, "That photo is too large.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export function appOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  return new URL(req.url).origin;
}
