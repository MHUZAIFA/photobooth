import "server-only";
import { Redis } from "@upstash/redis";
import { env } from "./env";

/**
 * The small slice of Redis this app needs. Production uses Upstash; local
 * development and tests use the in-memory version below, so the app runs
 * without any accounts set up.
 */
export interface KV {
  get(key: string): Promise<string | null>;
  /** With `nx`, only sets when the key is missing; returns whether it was set. */
  set(key: string, value: string, opts?: { ttlSeconds?: number; nx?: boolean }): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
  hget(key: string, field: string): Promise<string | null>;
  hgetall(key: string): Promise<Record<string, string> | null>;
  hset(key: string, values: Record<string, string>): Promise<void>;
  /** Sets one field only if it isn't there yet; returns whether it was set. */
  hsetnx(key: string, field: string, value: string): Promise<boolean>;
  hdel(key: string, ...fields: string[]): Promise<void>;
  /** Adds to several hash counters at once and sets the key's expiry. */
  hincrMany(key: string, counts: Record<string, number>, ttlSeconds: number): Promise<void>;
  expire(key: string, seconds: number): Promise<void>;
  /** Seconds left, -1 for no expiry, -2 when the key doesn't exist. */
  ttl(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  zadd(key: string, score: number, member: string): Promise<void>;
  zrem(key: string, member: string): Promise<void>;
  /** Highest scores first. */
  zrevrange(key: string, start: number, stop: number): Promise<string[]>;
  zcard(key: string): Promise<number>;
  /** Adds to the front of a list and keeps only the newest `keep` items. */
  lpushTrim(key: string, value: string, keep: number): Promise<void>;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
}

export class UpstashKV implements KV {
  constructor(private readonly r: Redis) {}
  async get(key: string) {
    return (await this.r.get<string>(key)) ?? null;
  }
  async set(key: string, value: string, opts?: { ttlSeconds?: number; nx?: boolean }) {
    const res = opts?.nx
      ? opts.ttlSeconds
        ? await this.r.set(key, value, { nx: true, ex: opts.ttlSeconds })
        : await this.r.set(key, value, { nx: true })
      : opts?.ttlSeconds
        ? await this.r.set(key, value, { ex: opts.ttlSeconds })
        : await this.r.set(key, value);
    return res === "OK";
  }
  async del(...keys: string[]) {
    if (keys.length) await this.r.del(...keys);
  }
  async hget(key: string, field: string) {
    return (await this.r.hget<string>(key, field)) ?? null;
  }
  async hgetall(key: string) {
    // With automatic deserialization off, Upstash returns the raw [field, value, field, value…] list.
    const res = (await this.r.hgetall(key)) as Record<string, string> | string[] | null;
    if (!res) return null;
    const obj = Array.isArray(res) ? Object.fromEntries(Array.from({ length: res.length / 2 }, (_, i) => [res[2 * i], res[2 * i + 1]])) : res;
    return Object.keys(obj).length ? obj : null;
  }
  async hset(key: string, values: Record<string, string>) {
    await this.r.hset(key, values);
  }
  async hsetnx(key: string, field: string, value: string) {
    return (await this.r.hsetnx(key, field, value)) === 1;
  }
  async hdel(key: string, ...fields: string[]) {
    if (fields.length) await this.r.hdel(key, ...fields);
  }
  async hincrMany(key: string, counts: Record<string, number>, ttlSeconds: number) {
    const entries = Object.entries(counts);
    if (!entries.length) return;
    const p = this.r.pipeline();
    for (const [field, by] of entries) p.hincrby(key, field, by);
    p.expire(key, ttlSeconds);
    await p.exec();
  }
  async expire(key: string, seconds: number) {
    await this.r.expire(key, seconds);
  }
  async ttl(key: string) {
    return this.r.ttl(key);
  }
  async incr(key: string) {
    return this.r.incr(key);
  }
  async zadd(key: string, score: number, member: string) {
    await this.r.zadd(key, { score, member });
  }
  async zrem(key: string, member: string) {
    await this.r.zrem(key, member);
  }
  async zrevrange(key: string, start: number, stop: number) {
    return this.r.zrange<string[]>(key, start, stop, { rev: true });
  }
  async zcard(key: string) {
    return this.r.zcard(key);
  }
  async lpushTrim(key: string, value: string, keep: number) {
    await this.r.lpush(key, value);
    await this.r.ltrim(key, 0, keep - 1);
  }
  async lrange(key: string, start: number, stop: number) {
    return this.r.lrange<string>(key, start, stop);
  }
}

type Entry = { value: string | Map<string, string> | Map<string, number>; expiresAt: number | null };

export class MemoryKV implements KV {
  private data = new Map<string, Entry>();
  constructor(private readonly now: () => number = Date.now) {}

  private live(key: string): Entry | undefined {
    const e = this.data.get(key);
    if (e && e.expiresAt !== null && e.expiresAt <= this.now()) {
      this.data.delete(key);
      return undefined;
    }
    return e;
  }
  private hash(key: string, create = false): Map<string, string> | undefined {
    const e = this.live(key);
    if (e && e.value instanceof Map) return e.value as Map<string, string>;
    if (!create) return undefined;
    const m = new Map<string, string>();
    this.data.set(key, { value: m, expiresAt: null });
    return m;
  }
  private zset(key: string, create = false): Map<string, number> | undefined {
    const e = this.live(key);
    if (e && e.value instanceof Map) return e.value as Map<string, number>;
    if (!create) return undefined;
    const m = new Map<string, number>();
    this.data.set(key, { value: m, expiresAt: null });
    return m;
  }

  async get(key: string) {
    const e = this.live(key);
    return e && typeof e.value === "string" ? e.value : null;
  }
  async set(key: string, value: string, opts?: { ttlSeconds?: number; nx?: boolean }) {
    if (opts?.nx && this.live(key)) return false;
    this.data.set(key, { value, expiresAt: opts?.ttlSeconds ? this.now() + opts.ttlSeconds * 1000 : null });
    return true;
  }
  async del(...keys: string[]) {
    keys.forEach((k) => this.data.delete(k));
  }
  async hget(key: string, field: string) {
    return this.hash(key)?.get(field) ?? null;
  }
  async hgetall(key: string) {
    const h = this.hash(key);
    return h && h.size ? Object.fromEntries(h) : null;
  }
  async hset(key: string, values: Record<string, string>) {
    const h = this.hash(key, true)!;
    Object.entries(values).forEach(([k, v]) => h.set(k, v));
  }
  async hsetnx(key: string, field: string, value: string) {
    const h = this.hash(key, true)!;
    if (h.has(field)) return false;
    h.set(field, value);
    return true;
  }
  async hdel(key: string, ...fields: string[]) {
    const h = this.hash(key);
    fields.forEach((f) => h?.delete(f));
  }
  async hincrMany(key: string, counts: Record<string, number>, ttlSeconds: number) {
    const h = this.hash(key, true)!;
    for (const [field, by] of Object.entries(counts)) h.set(field, String(Number(h.get(field) ?? 0) + by));
    await this.expire(key, ttlSeconds);
  }
  async expire(key: string, seconds: number) {
    const e = this.live(key);
    if (e) e.expiresAt = this.now() + seconds * 1000;
  }
  async ttl(key: string) {
    const e = this.live(key);
    if (!e) return -2;
    if (e.expiresAt === null) return -1;
    return Math.ceil((e.expiresAt - this.now()) / 1000);
  }
  async incr(key: string) {
    const e = this.live(key);
    const next = (e && typeof e.value === "string" ? Number(e.value) : 0) + 1;
    this.data.set(key, { value: String(next), expiresAt: e?.expiresAt ?? null });
    return next;
  }
  async zadd(key: string, score: number, member: string) {
    this.zset(key, true)!.set(member, score);
  }
  async zrem(key: string, member: string) {
    this.zset(key)?.delete(member);
  }
  async zrevrange(key: string, start: number, stop: number) {
    const z = this.zset(key);
    if (!z) return [];
    const sorted = [...z.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
    return sorted.slice(start, stop === -1 ? undefined : stop + 1);
  }
  async zcard(key: string) {
    return this.zset(key)?.size ?? 0;
  }
  private lists = new Map<string, string[]>();
  async lpushTrim(key: string, value: string, keep: number) {
    const l = [value, ...(this.lists.get(key) ?? [])].slice(0, keep);
    this.lists.set(key, l);
  }
  async lrange(key: string, start: number, stop: number) {
    return (this.lists.get(key) ?? []).slice(start, stop === -1 ? undefined : stop + 1);
  }
}

const globalForKv = globalThis as unknown as { __sbsKv?: KV };

export function getKV(): KV {
  if (globalForKv.__sbsKv) return globalForKv.__sbsKv;
  let kv: KV;
  if (env.redisUrl && env.redisToken) {
    kv = new UpstashKV(new Redis({ url: env.redisUrl, token: env.redisToken, automaticDeserialization: false }));
  } else {
    if (env.isProd && process.env.VERCEL) {
      throw new Error("Upstash Redis is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
    }
    kv = new MemoryKV();
  }
  globalForKv.__sbsKv = kv;
  return kv;
}
