import { getBlobStore } from "@/server/blob";
import { safeEqual } from "@/server/crypto";
import { env } from "@/server/env";
import { bearerToken, handle, HttpError, json } from "@/server/http";
import { SESSION_TTL_SECONDS } from "@/server/sessions";

/**
 * Nightly clean-up (see vercel.json). Shared-booth photos older than 24 hours
 * are deleted. Vercel Blob's own auto-delete is a second safety net.
 */
export const GET = handle(async (req: Request) => {
  const token = bearerToken(req);
  if (!env.cronSecret || !token || !safeEqual(token, env.cronSecret)) throw new HttpError(401, "Unauthorized.");
  const blob = getBlobStore();
  const cutoff = new Date(Date.now() - SESSION_TTL_SECONDS * 1000);
  // Shared-booth photos and guests' 24-hour digital copies. Album strips are never touched.
  const stale = [...(await blob.listOlder("sessions/", cutoff)), ...(await blob.listOlder("copies/", cutoff))];
  for (let i = 0; i < stale.length; i += 500) await blob.del(stale.slice(i, i + 500));
  return json({ deleted: stale.length });
});
