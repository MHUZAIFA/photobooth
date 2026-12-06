import "server-only";
import { z } from "zod";
import { CAPTION_MAX } from "@/lib/api-types";
import { FILTERS, type FilterId } from "@/lib/filters";
import { isFrameId } from "@/lib/frames";
import { MAX_ZOOM } from "@/lib/geometry";
import { isLayoutId } from "@/lib/layouts";
import { cleanText, DATE_CUSTOM_MAX, DEFAULT_TEXT, isTextColor, LABEL_MAX, SUBTITLE_MAX, TEXT_FONTS, type LabelSpot, type TextFontId } from "@/lib/text";

/** Strips control characters and trims; captions end up printed, so keep them plain text. */
export const captionSchema = z
  .string()
  .max(CAPTION_MAX * 2)
  .transform((s) =>
    s
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, CAPTION_MAX),
  );

export const filterSchema = z.enum(FILTERS.map((f) => f.id) as [FilterId, ...FilterId[]]);

const cleaned = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((s) => cleanText(s, max));

const sizeSchema = z.enum(["sm", "md", "lg"]);

export const labelSchema = z
  .object({
    text: cleaned(LABEL_MAX),
    style: z.enum(["bubble", "tag", "plain"]),
    spot: z.number().int().min(0).max(8),
    size: sizeSchema,
  })
  .transform((l) => (l.text.trim() ? { ...l, spot: l.spot as LabelSpot } : null));

export const textSchema = z.object({
  font: z.enum(TEXT_FONTS.map((f) => f.id) as [TextFontId, ...TextFontId[]]),
  color: z.string().refine(isTextColor, "Unknown colour"),
  size: sizeSchema,
  subtitle: cleaned(SUBTITLE_MAX),
  dateStyle: z.enum(["dots", "long", "custom"]),
  dateCustom: cleaned(DATE_CUSTOM_MAX),
});

export const labelsSchema = z.array(labelSchema.nullable()).max(16);

const settingsFields = {
  frameId: z.string().refine(isFrameId, "Unknown frame"),
  filter: filterSchema,
  caption: captionSchema,
  showDate: z.boolean(),
  text: textSchema,
  labels: labelsSchema,
};

/** Full settings when a booth is created. Text and labels are optional for older clients. */
export const settingsSchema = z.object({
  ...settingsFields,
  text: textSchema.default(DEFAULT_TEXT),
  labels: labelsSchema.default([]),
});

/** Updates: every field optional and no defaults, so a missing field means "unchanged". */
export const settingsPatchSchema = z.object(settingsFields).partial().strict();

export const createSessionSchema = z.object({
  layoutId: z.string().refine(isLayoutId, "Unknown layout"),
  settings: settingsSchema,
});

export const cropSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  zoom: z.number().min(1).max(MAX_ZOOM),
});

export const slotIndexSchema = z.coerce.number().int().min(0).max(15);

export const restoreSchema = z.object({ code: z.string().min(8).max(40) });

export const adminLoginSchema = z.object({ password: z.string().min(1).max(256) });

export const reviewSchema = z.object({ decision: z.enum(["approve", "reject"]) });

const b64url = z
  .string()
  .min(8)
  .max(256)
  .regex(/^[A-Za-z0-9_-]+=*$/);

/** The browser push services. Anything else is refused, so the server never posts to an address someone made up. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/];

export const isPushServiceUrl = (value: string) => {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && u.port === "" && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
};

/** A browser's push subscription. */
export const pushSubscriptionSchema = z.object({
  endpoint: z.string().max(1024).refine(isPushServiceUrl),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({ p256dh: b64url, auth: b64url }),
});

export const pushUnsubscribeSchema = z.object({ endpoint: z.url().max(1024) });
