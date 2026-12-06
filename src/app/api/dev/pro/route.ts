import { cookies } from "next/headers";
import { z } from "zod";
import { DEV_PRO_COOKIE } from "@/server/auth";
import { env } from "@/server/env";
import { assertSameOrigin, handle, HttpError, json, readJson } from "@/server/http";

const schema = z.object({ pro: z.boolean().nullable() });

export const POST = handle(async (req: Request) => {
  if (env.isProd) throw new HttpError(404, "Not found.");
  assertSameOrigin(req);
  const parsed = schema.safeParse(await readJson(req, 256));
  if (!parsed.success) throw new HttpError(400, "Send { pro: true | false | null }.");
  const jar = await cookies();
  if (parsed.data.pro === null) jar.delete(DEV_PRO_COOKIE);
  else jar.set(DEV_PRO_COOKIE, parsed.data.pro ? "1" : "0", { httpOnly: true, sameSite: "strict", path: "/" });
  return json({ ok: true });
});
