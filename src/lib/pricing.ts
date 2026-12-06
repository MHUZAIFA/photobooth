/**
 * Pro price labels shown on the site. The real price lives in Stripe; keep these in sync.
 *
 * NEXT_PUBLIC_PRO_PRICE_LABEL          e.g. "$4.99"  (what people pay)
 * NEXT_PUBLIC_PRO_REGULAR_PRICE_LABEL  e.g. "$7.99"  (optional launch-price anchor)
 *
 * Only set the regular price if you genuinely plan to charge it later.
 * Showing a "regular" price you never charge is misleading, and illegal in some countries.
 */
export const PRO_PRICE = process.env.NEXT_PUBLIC_PRO_PRICE_LABEL || "$4.99";
export const PRO_REGULAR_PRICE = process.env.NEXT_PUBLIC_PRO_REGULAR_PRICE_LABEL || null;

/** Strips a signed-in free account keeps in its album. Pro keeps any number. */
export const FREE_ALBUM_STRIPS = 3;
