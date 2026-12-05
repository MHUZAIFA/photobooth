import "server-only";
import { randomId } from "@/lib/ids";
import { looksLikeJpeg, MAX_UPLOAD_BYTES } from "@/lib/image";
import { sha256Hex, tokenMatchesHash } from "./crypto";
import { HttpError } from "./http";
import type { Deps } from "./sessions";

/**
 * Finished strips hosted for a short link and QR code (/c/{id}).
 *
 * - Guests: the copy lives for 24 hours, then it's gone. A private delete key
 *   lets them remove it sooner.
 * - Signed-in people: the copy goes into their album and stays until they
 *   delete it.
 * Only the finished strip is kept, never the individual photos.
 */
export const GUEST_STRIP_TTL_SECONDS = 24 * 60 * 60;
const key = (id: string) => `sbs:strip:${id}`;
const albumKey = (userId: string) => `sbs:album:${userId}`;

export interface StripRecord {
  id: string;
  owner: string | null;
  pathname: string;
  caption: string;
  createdAt: number;
  expiresAt: number | null;
  deleteHash: string | null;
}

export interface StripPublic {
  id: string;
  caption: string;
  createdAt: number;
  expiresAt: number | null;
  saved: boolean;
}

export function toPublic(r: StripRecord): StripPublic {
  return { id: r.id, caption: r.caption, createdAt: r.createdAt, expiresAt: r.expiresAt, saved: r.owner !== null };
}

export async function createStrip(
  deps: Deps,
  bytes: Uint8Array,
  opts: { owner: string | null; caption: string },
): Promise<{ record: StripRecord; deleteKey: string | null }> {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(413, "That strip is too large.");
  if (!looksLikeJpeg(bytes)) throw new HttpError(415, "The strip must be sent as JPEG.");
  const now = (deps.now ?? Date.now)();
  const id = randomId(16);
  const guest = opts.owner === null;
  // Album files are grouped by a hash of the user id, so storage paths never reveal who someone is.
  const folder = guest ? "copies" : `albums/${sha256Hex(`album:${opts.owner}`).slice(0, 20)}`;
  const pathname = `${folder}/${id}.jpg`;
  await deps.blob.put(pathname, bytes, { ttlDays: guest ? 1 : null });
  const deleteKey = guest ? randomId(16) : null;
  const record: StripRecord = {
    id,
    owner: opts.owner,
    pathname,
    caption: opts.caption,
    createdAt: now,
    expiresAt: guest ? now + GUEST_STRIP_TTL_SECONDS * 1000 : null,
    deleteHash: deleteKey ? sha256Hex(deleteKey) : null,
  };
  await deps.kv.set(key(id), JSON.stringify(record), guest ? { ttlSeconds: GUEST_STRIP_TTL_SECONDS } : undefined);
  if (opts.owner) await deps.kv.zadd(albumKey(opts.owner), now, id);
  return { record, deleteKey };
}

export async function getStrip(deps: Deps, id: string): Promise<StripRecord | null> {
  const raw = await deps.kv.get(key(id));
  if (!raw) return null;
  const r = JSON.parse(raw) as StripRecord;
  if (r.expiresAt !== null && r.expiresAt <= (deps.now ?? Date.now)()) return null;
  return r;
}

/** The owner (signed in) or whoever holds the guest delete key may delete. */
export async function deleteStrip(deps: Deps, id: string, who: { userId: string | null; deleteKey: string | null }) {
  const r = await getStrip(deps, id);
  if (!r) return;
  const allowed = (r.owner !== null && r.owner === who.userId) || tokenMatchesHash(who.deleteKey, r.deleteHash);
  if (!allowed) throw new HttpError(404, "Not found.");
  await deps.blob.del([r.pathname]);
  await deps.kv.del(key(id));
  if (r.owner) await deps.kv.zrem(albumKey(r.owner), id);
}

export async function listAlbum(deps: Deps, userId: string, offset = 0, limit = 60): Promise<StripPublic[]> {
  const ids = await deps.kv.zrevrange(albumKey(userId), offset, offset + limit - 1);
  const records = await Promise.all(ids.map((id) => getStrip(deps, id)));
  return records.filter((r): r is StripRecord => r !== null).map(toPublic);
}

/** Moves a guest copy into the signed-in person's album (e.g. they signed in after scanning). */
export async function claimStrip(deps: Deps, id: string, userId: string, deleteKey: string | null): Promise<StripRecord> {
  const r = await getStrip(deps, id);
  if (!r || r.owner !== null || !tokenMatchesHash(deleteKey, r.deleteHash)) throw new HttpError(404, "Not found.");
  await deps.blob.setTtl(r.pathname, null);
  const next: StripRecord = { ...r, owner: userId, expiresAt: null, deleteHash: null };
  await deps.kv.set(key(id), JSON.stringify(next));
  await deps.kv.zadd(albumKey(userId), r.createdAt, id);
  return next;
}
