import "server-only";
import { del, get, list, put, setTtl } from "@vercel/blob";
import { env } from "./env";

/**
 * Photo storage. Every photo is stored as a private blob: there is no public
 * URL, and it can only be read through our API after a token check.
 * We store the bytes exactly as the browser sent them; nothing is analysed or changed.
 */
export interface BlobStore {
  put(pathname: string, bytes: Uint8Array, opts: { ttlDays: number | null }): Promise<void>;
  read(pathname: string): Promise<{ stream: ReadableStream<Uint8Array>; contentType: string; size: number | null } | null>;
  del(pathnames: string[]): Promise<void>;
  /** Changes or removes (null) the auto-delete timer. */
  setTtl(pathname: string, ttlDays: number | null): Promise<void>;
  /** Pathnames under a prefix uploaded before `before`. Used by the nightly clean-up. */
  listOlder(prefix: string, before: Date): Promise<string[]>;
}

class VercelBlobStore implements BlobStore {
  async put(pathname: string, bytes: Uint8Array, opts: { ttlDays: number | null }) {
    await put(pathname, Buffer.from(bytes), {
      access: "private",
      contentType: "image/jpeg",
      addRandomSuffix: false,
      allowOverwrite: false,
      ...(opts.ttlDays ? { ttlDays: opts.ttlDays } : {}),
    });
  }
  async read(pathname: string) {
    const res = await get(pathname, { access: "private" });
    if (!res || !res.stream) return null;
    return { stream: res.stream, contentType: "image/jpeg", size: res.blob.size ?? null };
  }
  async del(pathnames: string[]) {
    if (pathnames.length) await del(pathnames);
  }
  async setTtl(pathname: string, ttlDays: number | null) {
    await setTtl(pathname, { ttlDays });
  }
  async listOlder(prefix: string, before: Date) {
    const out: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const b of page.blobs) if (new Date(b.uploadedAt) < before) out.push(b.pathname);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  }
}

export class MemoryBlobStore implements BlobStore {
  readonly files = new Map<string, { bytes: Uint8Array; uploadedAt: Date; ttlDays: number | null }>();
  constructor(private readonly now: () => Date = () => new Date()) {}

  async put(pathname: string, bytes: Uint8Array, opts: { ttlDays: number | null }) {
    if (this.files.has(pathname)) throw new Error("Blob already exists");
    this.files.set(pathname, { bytes, uploadedAt: this.now(), ttlDays: opts.ttlDays });
  }
  async read(pathname: string) {
    const f = this.files.get(pathname);
    if (!f) return null;
    const bytes = f.bytes;
    return {
      stream: new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(bytes);
          c.close();
        },
      }),
      contentType: "image/jpeg",
      size: bytes.byteLength,
    };
  }
  async del(pathnames: string[]) {
    pathnames.forEach((p) => this.files.delete(p));
  }
  async setTtl(pathname: string, ttlDays: number | null) {
    const f = this.files.get(pathname);
    if (f) f.ttlDays = ttlDays;
  }
  async listOlder(prefix: string, before: Date) {
    return [...this.files.entries()].filter(([p, f]) => p.startsWith(prefix) && f.uploadedAt < before).map(([p]) => p);
  }
}

const globalForBlob = globalThis as unknown as { __sbsBlob?: BlobStore };

export function getBlobStore(): BlobStore {
  if (globalForBlob.__sbsBlob) return globalForBlob.__sbsBlob;
  let store: BlobStore;
  if (env.blobToken) store = new VercelBlobStore();
  else {
    if (env.isProd && process.env.VERCEL) throw new Error("Vercel Blob is not configured. Set BLOB_READ_WRITE_TOKEN.");
    store = new MemoryBlobStore();
  }
  globalForBlob.__sbsBlob = store;
  return store;
}
