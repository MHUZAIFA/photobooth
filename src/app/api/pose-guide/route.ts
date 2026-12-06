import { z } from "zod";
import type { PoseGuideStatus } from "@/lib/api-types";
import { isFreeGuide, POSES } from "@/lib/poses";
import { isProRequest } from "@/server/auth";
import { clientKey, enforceLimit, guardMutation, handle, HttpError, json, readBody } from "@/server/http";
import { getKV } from "@/server/kv";
import { FREE_POSE_GUIDES, poseGuideTriesUsed, spendPoseGuideTry } from "@/server/poseGuide";
import { LIMITS } from "@/server/ratelimit";

const schema = z.object({ poseId: z.string().max(64).refine((id) => POSES.some((p) => p.id === id)) });

const status = (pro: boolean, remaining: number | null): PoseGuideStatus => ({ pro, remaining });

export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  if (await isProRequest()) return json(status(true, null));
  const used = await poseGuideTriesUsed(getKV(), clientKey(req));
  return json(status(false, Math.max(0, FREE_POSE_GUIDES - used)));
});

export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.poseGuide);
  const { poseId } = await readBody(req, schema, "Pick a pose from the list.", 1024);
  if (await isProRequest()) return json(status(true, null));
  if (isFreeGuide(poseId)) {
    const used = await poseGuideTriesUsed(getKV(), clientKey(req));
    return json(status(false, Math.max(0, FREE_POSE_GUIDES - used)));
  }
  const remaining = await spendPoseGuideTry(getKV(), clientKey(req));
  if (remaining === null) throw new HttpError(402, `You've used your ${FREE_POSE_GUIDES} free pose guides. They come with Pro.`);
  return json(status(false, remaining));
});
