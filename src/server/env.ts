import "server-only";

const isProd = process.env.NODE_ENV === "production";

function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : undefined;
}

export const env = {
  isProd,
  appUrl: read("NEXT_PUBLIC_APP_URL"),
  blobToken: read("BLOB_READ_WRITE_TOKEN"),
  redisUrl: read("UPSTASH_REDIS_REST_URL") ?? read("KV_REST_API_URL"),
  redisToken: read("UPSTASH_REDIS_REST_TOKEN") ?? read("KV_REST_API_TOKEN"),
  stripeSecretKey: read("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: read("STRIPE_WEBHOOK_SECRET"),
  stripeProPriceId: read("STRIPE_PRO_PRICE_ID"),
  adminPassword: read("ADMIN_PASSWORD"),
  cronSecret: read("CRON_SECRET"),
  devPro: read("DEV_PRO")?.toLowerCase(),
};

export class ConfigError extends Error {}

/**
 * Secret used to sign cookies. In development a fixed fallback keeps the app
 * usable out of the box; in production a missing secret is a hard error.
 */
export function licenseSecret(): string {
  const v = read("LICENSE_SECRET");
  if (v && v.length >= 32) return v;
  if (isProd) throw new ConfigError("LICENSE_SECRET must be set to at least 32 characters.");
  return "dev-only-license-secret-do-not-use-in-production";
}
