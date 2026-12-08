import "server-only";
import { isUsageField } from "@/lib/usage";
import type { KV } from "./kv";

export const USAGE_RETENTION_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export const dayOf = (at: number) => new Date(at).toISOString().slice(0, 10);
const usageKey = (day: string) => `sbs:usage:${day}`;

/** Adds the valid events to today's totals and drops the rest. Returns how many were counted. */
export async function recordUsage(kv: KV, fields: string[], now = Date.now()): Promise<number> {
  const counts: Record<string, number> = {};
  let n = 0;
  for (const f of fields) {
    if (!isUsageField(f)) continue;
    counts[f] = (counts[f] ?? 0) + 1;
    n++;
  }
  await kv.hincrMany(usageKey(dayOf(now)), counts, (USAGE_RETENTION_DAYS + 2) * 24 * 60 * 60);
  return n;
}

/** Daily totals, oldest day first. */
export async function readUsage(kv: KV, days: number, now = Date.now()): Promise<{ day: string; counts: Record<string, number> }[]> {
  const list = Array.from({ length: days }, (_, i) => dayOf(now - (days - 1 - i) * DAY_MS));
  const hashes = await Promise.all(list.map((d) => kv.hgetall(usageKey(d))));
  return list.map((day, i) => ({
    day,
    counts: Object.fromEntries(Object.entries(hashes[i] ?? {}).map(([k, v]) => [k, Number(v) || 0])),
  }));
}
