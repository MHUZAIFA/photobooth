import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { sha256Hex } from "./crypto";
import { licenseSecret } from "./env";
import type { KV } from "./kv";
import { ACCOUNTS_ON } from "./user";

export type AuditCategory = "payment" | "account" | "content" | "admin";

export const AUDIT_CATEGORIES: AuditCategory[] = ["payment", "account", "content", "admin"];

/** Payment records are kept as long as tax and accounting rules usually ask; the rest long enough to look into problems. */
export const AUDIT_RETENTION_DAYS: Record<AuditCategory, number> = {
  payment: 7 * 365 + 2,
  account: 2 * 365,
  admin: 2 * 365,
  content: 365,
};

const MAX_PER_DAY = 100_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AuditDetail = Record<string, string | number | boolean | null>;

export interface AuditEvent {
  at: number;
  category: AuditCategory;
  action: string;
  actor: string;
  email?: string | null;
  target?: string;
  detail?: AuditDetail;
}

/** A stable stand-in for an account id, so one person's entries can be found together. */
export function userRef(userId: string): string {
  return `u_${sha256Hex(`audit:${licenseSecret()}:${userId}`).slice(0, 24)}`;
}

const emailKey = (userId: string) => `sbs:audit:email:${userRef(userId)}`;
const EMAIL_CACHE_MS = 10 * 60 * 1000;
const emailCache = new Map<string, { email: string | null; until: number }>();

/** Remembers an account's email for the log, for as long as payment records are kept. */
export async function rememberEmail(kv: KV, userId: string, email: string | null): Promise<void> {
  emailCache.set(userId, { email, until: Date.now() + EMAIL_CACHE_MS });
  if (email) await kv.set(emailKey(userId), email, { ttlSeconds: AUDIT_RETENTION_DAYS.payment * 24 * 60 * 60 });
}

/** The account's email: from memory, then our records, then Clerk. Still found after the account is deleted. */
export async function emailOf(kv: KV, userId: string): Promise<string | null> {
  const cached = emailCache.get(userId);
  if (cached && cached.until > Date.now()) return cached.email;
  let email = await kv.get(emailKey(userId));
  if (!email && ACCOUNTS_ON) {
    try {
      const user = await (await clerkClient()).users.getUser(userId);
      email = user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? null;
      if (email) await rememberEmail(kv, userId, email);
    } catch {
      email = null;
    }
  }
  emailCache.set(userId, { email, until: Date.now() + EMAIL_CACHE_MS });
  return email;
}

const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);
const dayKey = (category: AuditCategory, day: string) => `sbs:audit:${category}:${day}`;

type AuditInput = Omit<AuditEvent, "at" | "actor" | "email"> & {
  at?: number;
  /** The signed-in account behind the action (null for guests). Its reference and email are added. */
  user?: string | null;
  /** Who acted, when it wasn't the person themselves: stripe, clerk or admin. */
  actor?: string;
};

/** Writes one entry. Never throws: a failed log is reported but doesn't break what the person was doing. */
export async function audit(kv: KV, event: AuditInput): Promise<void> {
  const { user, ...rest } = event;
  try {
    const entry: AuditEvent = {
      ...rest,
      at: event.at ?? Date.now(),
      actor: event.actor ?? (user ? userRef(user) : "guest"),
      ...(user ? { email: await emailOf(kv, user) } : {}),
    };
    if (user && event.actor) entry.target ??= userRef(user);
    const k = dayKey(entry.category, dayOf(entry.at));
    await kv.lpushTrim(k, JSON.stringify(entry), MAX_PER_DAY);
    await kv.expire(k, AUDIT_RETENTION_DAYS[entry.category] * 24 * 60 * 60);
  } catch (err) {
    console.error("[audit] write failed", event.category, event.action, err);
  }
}

/** Every entry of these categories from the last `days` days, unsorted. For counting, not display. */
export async function auditEvents(kv: KV, categories: AuditCategory[], days: number, now = Date.now()): Promise<AuditEvent[]> {
  const keys = categories.flatMap((c) => Array.from({ length: days }, (_, i) => dayKey(c, dayOf(now - i * DAY_MS))));
  const lists = await Promise.all(keys.map((k) => kv.lrange(k, 0, -1)));
  return lists.flat().flatMap((raw) => {
    try {
      return [JSON.parse(raw) as AuditEvent];
    } catch {
      return [];
    }
  });
}

export async function readAudit(
  kv: KV,
  opts: { categories?: AuditCategory[]; days?: number; actor?: string; email?: string; limit?: number; now?: number } = {},
): Promise<AuditEvent[]> {
  const categories = opts.categories?.length ? opts.categories : AUDIT_CATEGORIES;
  const days = Math.max(1, Math.min(90, opts.days ?? 7));
  const limit = Math.max(1, Math.min(1000, opts.limit ?? 300));
  const now = opts.now ?? Date.now();
  const keys = categories.flatMap((c) => Array.from({ length: days }, (_, i) => dayKey(c, dayOf(now - i * DAY_MS))));
  const email = opts.email?.trim().toLowerCase();
  const perKey = opts.actor || email ? 5000 : limit;
  const lists = await Promise.all(keys.map((k) => kv.lrange(k, 0, perKey - 1)));
  const events = lists
    .flat()
    .map((raw) => {
      try {
        return JSON.parse(raw) as AuditEvent;
      } catch {
        return null;
      }
    })
    .filter((e): e is AuditEvent => e !== null && (!opts.actor || e.actor === opts.actor) && (!email || e.email?.toLowerCase() === email));
  return events.sort((a, b) => b.at - a.at).slice(0, limit);
}
