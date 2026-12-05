import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/**
 * Clerk reads the signed-in user on each request. When Clerk isn't configured
 * (local development, previews without keys) requests pass straight through.
 */
const enabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);

export default enabled ? clerkMiddleware() : () => NextResponse.next();

export const config = {
  matcher: [
    // Everything except static files and Next internals.
    "/((?!_next|sw\\.js|pwa-icon|icon\\.svg|apple-icon|manifest\\.webmanifest|.*\\.(?:css|js|json|png|jpg|jpeg|gif|svg|ico|webp|woff2?|ttf|txt)$).*)",
    "/(api|trpc)(.*)",
  ],
};
