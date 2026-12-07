import "server-only";
import { randomId } from "@/lib/ids";
import { looksLikeJpeg, MAX_UPLOAD_BYTES } from "@/lib/image";
import { FREE_ALBUM_STRIPS } from "@/lib/pricing";
import { sha256Hex, tokenMatchesHash } from "./crypto";
import { HttpError } from "./http";
import { waitingOnGuest, type Deps } from "./sessions";

/**
 * Finished strips hosted for a short link and QR code (/c/{id}).
 *
 * - Guests: the copy lives for 24 hours, then it's gone. A private delete key
 *   lets them remove it sooner.
 * - Signed-in people: the copy goes into their album and stays until they
 *   delete it. Free accounts keep up to FREE_ALBUM_STRIPS; past that, a new strip
 *   is kept for 24 hours like a guest's, so its link and QR code still work.
 * Only the finished strip is kept, never the individual photos.
 */
export const GUEST_STRIP_TTL_SECONDS = 24 * 60 * 60;
const key = (id: string) => `sbs:strip:${id}`;
const albumKey = (userId: string) => `sbs:album:${userId}`;
/** Which album strip was made from which photos, so re-saving an edit replaces it. */
const sourcesKey = (userId: string) => `sbs:album-src:${userId}`;

export interface StripRecord {
  id: string;
  owner: string | null;
  pathname: string;
  caption: string;
  createdAt: number;
  expiresAt: number | null;
  deleteHash: string | null;
  /** The shared booth this strip came from, so the album can offer its invite link again. */
  boothId?: string;
}

export interface StripPublic {
  id: string;
  caption: string;
  createdAt: number;
  expiresAt: number | null;
  saved: boolean;
}

export interface AlbumItem extends StripPublic {
  /** Set while the other person still has to add their photos. */
  booth?: string;
}

export const ALBUM_FULL_MESSAGE = `Your album holds ${FREE_ALBUM_STRIPS} strips. Delete one, or get Pro to keep as many as you like.`;

/** Whether this account may add another strip to its album. */
export async function albumHasRoom(deps: Deps, userId: string, isPro: boolean, freeing = 0): Promise<boolean> {
  return isPro || (await deps.kv.zcard(albumKey(userId))) - freeing < FREE_ALBUM_STRIPS;
}

const mayDelete = (r: StripRecord, who: { userId: string | null; deleteKey: string | null }) =>
  (r.owner !== null && r.owner === who.userId) || tokenMatchesHash(who.deleteKey, r.deleteHash);

async function forget(deps: Deps, r: StripRecord) {
  await deps.blob.del([r.pathname]);
  await deps.kv.del(key(r.id));
  if (r.owner) await deps.kv.zrem(albumKey(r.owner), r.id);
}

/** A strip whose image is gone can never be shown again, so it shouldn't take up an album slot. */
export async function forgetLostStrip(deps: Deps, r: StripRecord) {
  await deps.kv.del(key(r.id));
  if (r.owner) await deps.kv.zrem(albumKey(r.owner), r.id);
}

export async function albumSize(deps: Deps, userId: string): Promise<number> {
  return deps.kv.zcard(albumKey(userId));
}

export async function deleteAlbum(deps: Deps, userId: string): Promise<number> {
  const ids = await deps.kv.zrevrange(albumKey(userId), 0, -1);
  const records = await Promise.all(ids.map((id) => getStrip(deps, id)));
  const mine = records.filter((r): r is StripRecord => r !== null && r.owner === userId);
  if (mine.length) await deps.blob.del(mine.map((r) => r.pathname));
  await deps.kv.del(...mine.map((r) => key(r.id)), albumKey(userId), sourcesKey(userId));
  return mine.length;
}

export function toPublic(r: StripRecord): StripPublic {
  return { id: r.id, caption: r.caption, createdAt: r.createdAt, expiresAt: r.expiresAt, saved: r.owner !== null };
}

export async function createStrip(
  deps: Deps,
  bytes: Uint8Array,
  opts: {
    owner: string | null;
    caption: string;
    isPro?: boolean;
    /** The earlier upload of this same strip (before an edit). It's replaced, so one strip is one album entry. */
    replaces?: { id: string; deleteKey: string | null };
    /** A fingerprint of the strip's photos. A signed-in person's earlier strip from the same photos is replaced. */
    source?: string;
    /** The shared booth it came from, already checked to be this person's. */
    boothId?: string;
  },
): Promise<{ record: StripRecord; deleteKey: string | null; albumFull: boolean }> {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(413, "That strip is too large.");
  if (!looksLikeJpeg(bytes)) throw new HttpError(415, "The strip must be sent as JPEG.");
  const now = (deps.now ?? Date.now)();
  const id = randomId(16);
  const sourceId = opts.owner && opts.source ? await deps.kv.hget(sourcesKey(opts.owner), opts.source) : null;
  const previousId = opts.replaces?.id ?? sourceId;
  const previous = previousId ? await getStrip(deps, previousId) : null;
  const old = previous && mayDelete(previous, { userId: opts.owner, deleteKey: opts.replaces?.deleteKey ?? null }) ? previous : null;
  const freeing = old && old.owner !== null && old.owner === opts.owner ? 1 : 0;
  const albumFull = opts.owner !== null && !(await albumHasRoom(deps, opts.owner, opts.isPro ?? false, freeing));
  const owner = albumFull ? null : opts.owner;
  const guest = owner === null;
  // Album files are grouped by a hash of the user id, so storage paths never reveal who someone is.
  const folder = guest ? "copies" : `albums/${sha256Hex(`album:${owner}`).slice(0, 20)}`;

  // An edit of a strip kept the same way (same album, or the same guest copy) keeps its id,
  // so links and printed QR codes keep working. Only the image is swapped.
  const inPlace = old !== null && old.owner === owner;
  const stripId = inPlace ? old.id : id;
  const pathname = inPlace ? `${folder}/${stripId}-${randomId(6)}.jpg` : `${folder}/${stripId}.jpg`;
  await deps.blob.put(pathname, bytes, { ttlDays: guest ? 1 : null });
  const deleteKey = guest ? (inPlace ? (opts.replaces?.deleteKey ?? null) : randomId(16)) : null;
  const record: StripRecord = inPlace
    ? { ...old, pathname, caption: opts.caption, boothId: opts.boothId ?? old.boothId }
    : {
        id: stripId,
        owner,
        pathname,
        caption: opts.caption,
        createdAt: now,
        expiresAt: guest ? now + GUEST_STRIP_TTL_SECONDS * 1000 : null,
        deleteHash: deleteKey ? sha256Hex(deleteKey) : null,
        ...(opts.boothId ? { boothId: opts.boothId } : {}),
      };
  const ttlSeconds = record.expiresAt === null ? undefined : Math.max(1, Math.ceil((record.expiresAt - now) / 1000));
  await deps.kv.set(key(stripId), JSON.stringify(record), ttlSeconds ? { ttlSeconds } : undefined);
  if (owner) await deps.kv.zadd(albumKey(owner), now, stripId);
  if (owner && opts.source) await deps.kv.hset(sourcesKey(owner), { [opts.source]: stripId });
  if (old && inPlace) await deps.blob.del([old.pathname]);
  else if (old) await forget(deps, old);
  return { record, deleteKey, albumFull };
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
  if (!mayDelete(r, who)) throw new HttpError(404, "Not found.");
  await forget(deps, r);
}

export async function listAlbum(deps: Deps, userId: string, offset = 0, limit = 60): Promise<AlbumItem[]> {
  const ids = await deps.kv.zrevrange(albumKey(userId), offset, offset + limit - 1);
  const records = (await Promise.all(ids.map((id) => getStrip(deps, id)))).filter((r): r is StripRecord => r !== null);
  return Promise.all(
    records.map(async (r) => (r.boothId && (await waitingOnGuest(deps, r.boothId, userId)) ? { ...toPublic(r), booth: r.boothId } : toPublic(r))),
  );
}

/** Moves a guest copy into the signed-in person's album (e.g. they signed in after scanning). */
export async function claimStrip(deps: Deps, id: string, userId: string, deleteKey: string | null, isPro = false): Promise<StripRecord> {
  const r = await getStrip(deps, id);
  if (!r || r.owner !== null || !tokenMatchesHash(deleteKey, r.deleteHash)) throw new HttpError(404, "Not found.");
  if (!(await albumHasRoom(deps, userId, isPro))) throw new HttpError(403, ALBUM_FULL_MESSAGE);
  await deps.blob.setTtl(r.pathname, null);
  const next: StripRecord = { ...r, owner: userId, expiresAt: null, deleteHash: null };
  await deps.kv.set(key(id), JSON.stringify(next));
  await deps.kv.zadd(albumKey(userId), r.createdAt, id);
  return next;
}
