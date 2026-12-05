import type { ProStatus } from "@/lib/api-types";
import { currentLicense } from "@/server/auth";
import { handle, json } from "@/server/http";

export const GET = handle(async () => {
  const license = await currentLicense();
  const body: ProStatus = { pro: license !== null, code: license?.code ?? null };
  return json(body);
});
