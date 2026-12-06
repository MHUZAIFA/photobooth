import "server-only";
import { auth } from "@clerk/nextjs/server";
import { unstable_rethrow } from "next/navigation";
import { HttpError } from "./http";

export const ACCOUNTS_ON = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);

/** The signed-in user's id, or null for guests (and when accounts are switched off). */
export async function currentUserId(): Promise<string | null> {
  if (!ACCOUNTS_ON) return null;
  try {
    const { userId } = await auth();
    return userId ?? null;
  } catch (err) {
    unstable_rethrow(err);
    return null;
  }
}

export async function requireUserId(message: string): Promise<string> {
  const userId = await currentUserId();
  if (!userId) throw new HttpError(401, message);
  return userId;
}
