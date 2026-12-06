import "server-only";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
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

/**
 * Development without a Blob token: keeps photos in .data/blobs, so they survive dev server
 * restarts (strip records live in Redis, which does persist). Auto-delete timers are ignored.
 */
export class DiskBlobStore implements BlobStore {
  constructor(private readonly root = path.join(process.cwd(), ".data", "blobs")) {}

  private file(pathname: string) {
    const full = path.resolve(this.root, pathname);
    if (!full.startsWith(this.root + path.sep)) throw new Error("Bad blob path");
    return full;
  }
  async put(pathname: string, bytes: Uint8Array) {
    const full = this.file(pathname);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, bytes, { flag: "wx" });
  }
  async read(pathname: string) {
    const bytes = await readFile(this.file(pathname)).catch(() => null);
    if (!bytes) return null;
    const data = new Uint8Array(bytes);
    return {
      stream: new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(data);
          c.close();
        },
      }),
      contentType: "image/jpeg",
      size: data.byteLength,
    };
  }
  async del(pathnames: string[]) {
    await Promise.all(pathnames.map((p) => rm(this.file(p), { force: true })));
  }
  async setTtl() {}
  async listOlder(prefix: string, before: Date) {
    const out: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) await walk(full);
        else {
          const rel = path.relative(this.root, full).split(path.sep).join("/");
          if (rel.startsWith(prefix) && (await stat(full)).mtime < before) out.push(rel);
        }
      }
    };
    await walk(this.root);
    return out;
  }
}

const globalForBlob = globalThis as unknown as { __sbsBlobStore?: BlobStore };

export function getBlobStore(): BlobStore {
  if (globalForBlob.__sbsBlobStore) return globalForBlob.__sbsBlobStore;
  let store: BlobStore;
  if (env.blobToken) store = new VercelBlobStore();
  else {
    if (env.isProd && process.env.VERCEL) throw new Error("Vercel Blob is not configured. Set BLOB_READ_WRITE_TOKEN.");
    store = env.isProd ? new MemoryBlobStore() : new DiskBlobStore();
  }
  globalForBlob.__sbsBlobStore = store;
  return store;
}
