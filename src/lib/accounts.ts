/**
 * Accounts are optional. Without Clerk keys the app works exactly as before
 * (no sign-in, nothing kept beyond 24 hours); with keys, people can sign in
 * and keep their strips in an album for as long as they like.
 */
export const ACCOUNTS_ENABLED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export const SIGNED_OUT_URL = "/?signedout=1";
