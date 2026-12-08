import "server-only";
import type { KV } from "./kv";

export interface LimitRule {
  name: string;
  limit: number;
  windowSeconds: number;
}

export const LIMITS = {
  createSession: { name: "session-create", limit: 20, windowSeconds: 3600 },
  upload: { name: "upload", limit: 120, windowSeconds: 600 },
  read: { name: "read", limit: 900, windowSeconds: 600 },
  gallerySubmit: { name: "gallery-submit", limit: 10, windowSeconds: 3600 },
  checkout: { name: "checkout", limit: 20, windowSeconds: 3600 },
  restore: { name: "restore", limit: 10, windowSeconds: 900 },
  adminLogin: { name: "admin-login", limit: 5, windowSeconds: 900 },
  feedback: { name: "feedback", limit: 8, windowSeconds: 3600 },
  usage: { name: "usage", limit: 120, windowSeconds: 600 },
  poseGuide: { name: "pose-guide", limit: 30, windowSeconds: 600 },
  mutate: { name: "mutate", limit: 120, windowSeconds: 600 },
  admin: { name: "admin", limit: 300, windowSeconds: 600 },
} satisfies Record<string, LimitRule>;

/** Fixed-window counter. Simple, cheap (one INCR per request) and good enough for abuse control. */
export async function rateLimit(kv: KV, rule: LimitRule, identity: string): Promise<{ ok: boolean; retryAfter: number }> {
  const windowId = Math.floor(Date.now() / 1000 / rule.windowSeconds);
  const key = `sbs:rl:${rule.name}:${identity}:${windowId}`;
  const count = await kv.incr(key);
  if (count === 1) await kv.expire(key, rule.windowSeconds);
  const retryAfter = rule.windowSeconds - (Math.floor(Date.now() / 1000) % rule.windowSeconds);
  return { ok: count <= rule.limit, retryAfter };
}
