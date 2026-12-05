import { z } from "zod";
import { getKV } from "@/server/kv";
import { recordFeedback } from "@/server/feedback";
import { assertSameOrigin, enforceLimit, handle, HttpError, json, readJson } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";

const schema = z.object({
  rating: z.number().int().min(1).max(5),
  message: z.string().max(2000).transform((s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim()),
  email: z
    .string()
    .max(200)
    .transform((s) => s.trim())
    .pipe(z.union([z.literal(""), z.email()]))
    .optional(),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_\-.]*$/).default("/"),
  // Honeypot: real people never fill this hidden field.
  website: z.string().max(0).optional(),
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await enforceLimit(req, LIMITS.feedback);
  const parsed = schema.safeParse(await readJson(req, 8192));
  if (!parsed.success) throw new HttpError(400, "Please pick a star rating (and keep the message under 2,000 characters).");
  const { rating, message, email, page } = parsed.data;
  const { emailed } = await recordFeedback(getKV(), { rating, message, email: email || null, page, createdAt: Date.now() });
  return json({ ok: true, emailed }, { status: 201 });
});
