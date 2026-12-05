import "server-only";
import type { CreateSessionResponse, SessionGalleryView, SessionView, SlotInfo, StripSettings } from "@/lib/api-types";
import { getFrame } from "@/lib/frames";
import { DEFAULT_CROP, normalizeCrop, type Crop } from "@/lib/geometry";
import { randomId } from "@/lib/ids";
import { looksLikeJpeg, MAX_UPLOAD_BYTES } from "@/lib/image";
import { canEditSlot, getLayout, type Role } from "@/lib/layouts";
import { mergeLabels, normalizeSettings, settingsUsePro } from "@/lib/settings";
import { textUsesPro } from "@/lib/text";
import type { BlobStore } from "./blob";
import { sha256Hex, tokenMatchesHash } from "./crypto";
import { HttpError } from "./http";
import type { KV } from "./kv";

/** Shared booths live for exactly one day. */
export const SESSION_TTL_SECONDS = 24 * 60 * 60;
/** Vercel Blob's shortest auto-delete period, as a backstop to our own clean-up. */
export const SESSION_BLOB_TTL_DAYS = 1;

export interface Deps {
  kv: KV;
  blob: BlobStore;
  now?: () => number;
}

export interface StoredMeta {
  id: string;
  layoutId: string;
  settings: StripSettings;
  createdAt: number;
  expiresAt: number;
  creatorHash: string;
  guestHash: string;
  galleryId: string | null;
  /** Who in this booth has Pro. If anyone does, the whole booth gets Pro features. */
  pro?: { a?: boolean; b?: boolean };
}

export interface StoredSlot {
  pathname: string;
  version: string;
  crop: Crop;
}

export interface SessionContext {
  meta: StoredMeta;
  slots: Map<number, StoredSlot>;
  role: Role;
}

const key = (id: string) => `sbs:sess:${id}`;
const slotField = (i: number) => `slot:${i}`;

export async function createSession(
  deps: Deps,
  input: { layoutId: string; settings: StripSettings },
  isPro: boolean,
): Promise<CreateSessionResponse> {
  const layout = getLayout(input.layoutId);
  const settings = normalizeSettings(input.settings, layout);
  if (settingsUsePro(settings, layout.id) && !isPro) {
    throw new HttpError(402, "That setup uses Pro layouts, frames or text styles.");
  }
  const now = (deps.now ?? Date.now)();
  const id = randomId(16);
  const creatorToken = randomId(24);
  const guestToken = randomId(24);
  const meta: StoredMeta = {
    id,
    layoutId: layout.id,
    settings,
    createdAt: now,
    expiresAt: now + SESSION_TTL_SECONDS * 1000,
    creatorHash: sha256Hex(creatorToken),
    guestHash: sha256Hex(guestToken),
    galleryId: null,
    pro: isPro ? { a: true } : undefined,
  };
  await deps.kv.hset(key(id), { meta: JSON.stringify(meta) });
  await deps.kv.expire(key(id), SESSION_TTL_SECONDS);
  return { id, creatorToken, guestToken, expiresAt: meta.expiresAt };
}

export async function loadSession(deps: Deps, id: string): Promise<{ meta: StoredMeta; slots: Map<number, StoredSlot> } | null> {
  const raw = await deps.kv.hgetall(key(id));
  if (!raw?.meta) return null;
  const stored = JSON.parse(raw.meta) as StoredMeta;
  // Older booths were saved before text styling existed; fill in defaults.
  const meta: StoredMeta = { ...stored, settings: normalizeSettings(stored.settings, getLayout(stored.layoutId)) };
  // Redis expiry is the real guard; this covers clock edges and the in-memory store.
  if (meta.expiresAt <= (deps.now ?? Date.now)()) return null;
  const slots = new Map<number, StoredSlot>();
  for (const [field, value] of Object.entries(raw)) {
    if (field.startsWith("slot:")) slots.set(Number(field.slice(5)), JSON.parse(value) as StoredSlot);
  }
  return { meta, slots };
}

export function roleForToken(meta: StoredMeta, token: string | null): Role | null {
  if (tokenMatchesHash(token, meta.creatorHash)) return "a";
  if (tokenMatchesHash(token, meta.guestHash)) return "b";
  return null;
}

/** Loads a session and checks the bearer token. Same 404 for "missing" and "wrong token" so ids can't be probed. */
export async function requireSession(deps: Deps, id: string, token: string | null): Promise<SessionContext> {
  const loaded = await loadSession(deps, id);
  const role = loaded ? roleForToken(loaded.meta, token) : null;
  if (!loaded || !role) throw new HttpError(404, "This booth has closed or the link is incomplete.");
  return { ...loaded, role };
}

export function toView(ctx: SessionContext, gallery: SessionGalleryView | null): SessionView {
  const layout = getLayout(ctx.meta.layoutId);
  const slots: SlotInfo[] = layout.owners.map((owner, index) => {
    const s = ctx.slots.get(index);
    return { index, owner, version: s?.version ?? null, crop: s ? normalizeCrop(s.crop) : DEFAULT_CROP };
  });
  return {
    id: ctx.meta.id,
    layoutId: ctx.meta.layoutId,
    settings: ctx.meta.settings,
    role: ctx.role,
    createdAt: ctx.meta.createdAt,
    expiresAt: ctx.meta.expiresAt,
    slots,
    gallery,
    boothPro: boothHasPro(ctx.meta),
  };
}

/**
 * Re-applies the booth's expiry after a write. If the booth was deleted while
 * an upload was in flight, this makes the stray record expire on schedule too.
 */
async function keepExpiry(deps: Deps, ctx: SessionContext) {
  const seconds = Math.max(1, Math.ceil((ctx.meta.expiresAt - (deps.now ?? Date.now)()) / 1000));
  await deps.kv.expire(key(ctx.meta.id), seconds);
}

function assertCanEdit(ctx: SessionContext, index: number) {
  const layout = getLayout(ctx.meta.layoutId);
  if (!canEditSlot(layout, index, ctx.role)) {
    throw new HttpError(403, "That square belongs to the other person.");
  }
}

export async function putSlotPhoto(deps: Deps, ctx: SessionContext, index: number, bytes: Uint8Array, crop: Crop = DEFAULT_CROP) {
  assertCanEdit(ctx, index);
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(413, "That photo is too large.");
  if (!looksLikeJpeg(bytes)) throw new HttpError(415, "Photos must be sent as JPEG.");

  const version = randomId(8);
  const pathname = `sessions/${ctx.meta.id}/${index}-${version}.jpg`;
  await deps.blob.put(pathname, bytes, { ttlDays: SESSION_BLOB_TTL_DAYS });
  const previous = ctx.slots.get(index);
  const slot: StoredSlot = { pathname, version, crop: normalizeCrop(crop) };
  await deps.kv.hset(key(ctx.meta.id), { [slotField(index)]: JSON.stringify(slot) });
  await keepExpiry(deps, ctx);
  ctx.slots.set(index, slot);
  if (previous) await deps.blob.del([previous.pathname]).catch(() => undefined);
  return slot;
}

export async function setSlotCrop(deps: Deps, ctx: SessionContext, index: number, crop: Crop) {
  assertCanEdit(ctx, index);
  const slot = ctx.slots.get(index);
  if (!slot) throw new HttpError(404, "That square is empty.");
  const next = { ...slot, crop: normalizeCrop(crop) };
  await deps.kv.hset(key(ctx.meta.id), { [slotField(index)]: JSON.stringify(next) });
  await keepExpiry(deps, ctx);
  ctx.slots.set(index, next);
}

export async function clearSlot(deps: Deps, ctx: SessionContext, index: number) {
  assertCanEdit(ctx, index);
  const slot = ctx.slots.get(index);
  if (!slot) return;
  await deps.kv.hdel(key(ctx.meta.id), slotField(index));
  ctx.slots.delete(index);
  await deps.blob.del([slot.pathname]);
}

/**
 * The creator controls the frame, filter and caption. Each person controls the
 * words on their own squares. Pro is checked only for what this caller changes,
 * so a guest isn't blocked by a Pro font the creator picked.
 */
export async function updateSettings(deps: Deps, ctx: SessionContext, patch: Partial<StripSettings>, callerIsPro: boolean) {
  const isPro = callerIsPro || boothHasPro(ctx.meta);
  const layout = getLayout(ctx.meta.layoutId);
  const { labels: labelPatch, ...rest } = patch;
  const touchesStrip = Object.keys(rest).length > 0;
  if (touchesStrip && ctx.role !== "a") {
    throw new HttpError(403, "Only the person who started the booth can change the frame and caption.");
  }
  if (!isPro) {
    if (rest.frameId && getFrame(rest.frameId).pro) throw new HttpError(402, "That frame is part of Pro.");
    if (rest.text && textUsesPro(rest.text, [])) throw new HttpError(402, "That font or colour is part of Pro.");
  }

  const current = ctx.meta.settings;
  let labels = current.labels;
  if (labelPatch) {
    labels = mergeLabels(layout, current.labels, labelPatch, ctx.role);
    const mine = labels.filter((_, i) => layout.owners[i] === ctx.role);
    if (!isPro && mine.some(Boolean)) throw new HttpError(402, "Words on photos are part of Pro.");
  }
  const next = normalizeSettings({ ...current, ...rest, labels }, layout);
  ctx.meta = { ...ctx.meta, settings: next };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}

export function boothHasPro(meta: StoredMeta): boolean {
  return Boolean(meta.pro?.a || meta.pro?.b);
}

/** Records that this person has Pro, which unlocks Pro features for everyone in the booth. */
export async function markPro(deps: Deps, ctx: SessionContext) {
  if (ctx.meta.pro?.[ctx.role]) return;
  ctx.meta = { ...ctx.meta, pro: { ...ctx.meta.pro, [ctx.role]: true } };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}

export async function setGalleryId(deps: Deps, ctx: SessionContext, galleryId: string | null) {
  ctx.meta = { ...ctx.meta, galleryId };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}

export async function readSlot(deps: Deps, ctx: SessionContext, index: number) {
  const slot = ctx.slots.get(index);
  if (!slot) throw new HttpError(404, "That square is empty.");
  const file = await deps.blob.read(slot.pathname);
  if (!file) throw new HttpError(404, "That photo has already been deleted.");
  return { ...file, version: slot.version };
}

/** Deletes every photo and the session record right away. Only the creator can do this. */
export async function destroySession(deps: Deps, ctx: SessionContext) {
  if (ctx.role !== "a") throw new HttpError(403, "Only the person who started the booth can delete it.");
  // Re-read so photos the other person added after this request began are deleted too.
  const fresh = await loadSession(deps, ctx.meta.id);
  const slots = new Map([...ctx.slots, ...(fresh?.slots ?? [])]);
  await deps.kv.del(key(ctx.meta.id));
  await deps.blob.del([...slots.values()].map((s) => s.pathname));
}
