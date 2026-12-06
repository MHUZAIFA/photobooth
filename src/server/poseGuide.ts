import "server-only";
import type { KV } from "./kv";

export const FREE_POSE_GUIDES = 2;
const KEEP_SECONDS = 60 * 60 * 24 * 365;
const key = (client: string) => `sbs:pose-guide:${client}`;

export async function poseGuideTriesUsed(kv: KV, client: string): Promise<number> {
  return Number(await kv.get(key(client))) || 0;
}

/** Spends one free try for this client. Returns how many are left, or null when none were left. */
export async function spendPoseGuideTry(kv: KV, client: string): Promise<number | null> {
  const used = await kv.incr(key(client));
  if (used === 1) await kv.expire(key(client), KEEP_SECONDS);
  if (used > FREE_POSE_GUIDES) return null;
  return FREE_POSE_GUIDES - used;
}
