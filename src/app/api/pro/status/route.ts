import type { ProStatus } from "@/lib/api-types";
import { currentLicense } from "@/server/auth";
import { enforceLimit, handle, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";

export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  const license = await currentLicense();
  const body: ProStatus = { pro: license !== null, code: license && !license.gifted ? license.code : null };
  return json(body);
});
