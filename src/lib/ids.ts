/** Random identifiers using Web Crypto, available in browsers and Node alike. */

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 128 bits of randomness by default: impossible to guess in practice. */
export function randomId(bytes = 16): string {
  return toBase64Url(randomBytes(bytes));
}

/** Base64url ids we issue are exactly this shape; anything else is rejected early. */
export function isId(value: unknown, bytes = 16): value is string {
  const len = Math.ceil((bytes * 4) / 3);
  return typeof value === "string" && value.length === len && /^[A-Za-z0-9_-]+$/.test(value);
}

/** Crockford base32 without I, L, O and U so codes are easy to read aloud and type. */
const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Restore codes look like SBS-7K2Q-M9XD-4TRA (60 bits of randomness). */
export function restoreCode(): string {
  const bytes = randomBytes(12);
  const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % 32]);
  return `SBS-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`;
}

/** Accepts codes typed with spaces, lower case or easily confused letters. */
export function normalizeRestoreCode(input: string): string | null {
  let cleaned = input.toUpperCase().replace(/[\s_-]/g, "");
  if (cleaned.length === 15 && cleaned.startsWith("SBS")) cleaned = cleaned.slice(3);
  cleaned = cleaned.replace(/O/g, "0").replace(/[IL]/g, "1");
  if (!/^[0-9A-HJKMNP-TV-Z]{12}$/.test(cleaned)) return null;
  return `SBS-${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}`;
}
