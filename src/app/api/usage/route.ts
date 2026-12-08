import { z } from "zod";
import { getKV } from "@/server/kv";
import { guardMutation, handle, json, readBody } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { recordUsage } from "@/server/usage";

const schema = z.object({ e: z.array(z.string().max(64)).min(1).max(40) });

/** Anonymous usage counts from the site. No ids, no cookies: each event only adds one to a daily total. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.usage);
  const { e } = await readBody(req, schema, "Bad usage report.", 4096);
  const counted = await recordUsage(getKV(), e);
  return json({ counted }, { status: 202 });
});
