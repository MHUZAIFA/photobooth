import { z } from "zod";
import { getKV } from "@/server/kv";
import { recordFeedback } from "@/server/feedback";
import { guardMutation, handle, json, readBody } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { TOPIC_IDS } from "@/lib/feedbackTopics";

const schema = z.object({
  rating: z.number().int().min(1).max(5),
  message: z.string().max(2000).transform((s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim()),
  email: z
    .string()
    .max(200)
    .transform((s) => s.trim())
    .pipe(z.email()),
  topics: z.array(z.enum(TOPIC_IDS)).max(TOPIC_IDS.length).default([]),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_\-.]*$/).default("/"),
  website: z.string().max(0).optional(),
});

export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.feedback);
  const { rating, message, email, topics, page } = await readBody(req, schema, "Please pick a star rating and enter a valid email (and keep the message under 2,000 characters).", 8192);
  const { emailed } = await recordFeedback(getKV(), { rating, message, email, topics: [...new Set(topics)], page, createdAt: Date.now() });
  return json({ ok: true, emailed }, { status: 201 });
});
