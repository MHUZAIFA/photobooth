import { z } from "zod";
import type { PoseGuideStatus } from "@/lib/api-types";
import { isFreeGuide, POSES } from "@/lib/poses";
import { isProRequest } from "@/server/auth";
import { assertSameOrigin, clientKey, enforceLimit, handle, HttpError, json, readJson } from "@/server/http";
import { getKV } from "@/server/kv";
import { FREE_POSE_GUIDES, poseGuideTriesUsed, spendPoseGuideTry } from "@/server/poseGuide";
import { LIMITS } from "@/server/ratelimit";

const schema = z.object({ poseId: z.string().refine((id) => POSES.some((p) => p.id === id)) });

export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  const pro = await isProRequest();
  const used = pro ? 0 : await poseGuideTriesUsed(getKV(), clientKey(req));
  const body: PoseGuideStatus = { pro, remaining: pro ? null : Math.max(0, FREE_POSE_GUIDES - used) };
  return json(body);
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.poseGuide);
  const parsed = schema.safeParse(await readJson(req, 1024));
  if (!parsed.success) throw new HttpError(400, "Pick a pose from the list.");
  if (await isProRequest()) return json({ pro: true, remaining: null } satisfies PoseGuideStatus);
  if (isFreeGuide(parsed.data.poseId)) {
    const used = await poseGuideTriesUsed(getKV(), clientKey(req));
    return json({ pro: false, remaining: Math.max(0, FREE_POSE_GUIDES - used) } satisfies PoseGuideStatus);
  }
  const remaining = await spendPoseGuideTry(getKV(), clientKey(req));
  if (remaining === null) throw new HttpError(402, `You've used your ${FREE_POSE_GUIDES} free pose guides. They come with Pro.`);
  return json({ pro: false, remaining } satisfies PoseGuideStatus);
});
