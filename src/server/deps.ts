import "server-only";
import { isId } from "@/lib/ids";
import { getBlobStore } from "./blob";
import { HttpError } from "./http";
import { getKV } from "./kv";
import type { Deps, Viewer } from "./sessions";
import { ACCOUNTS_ON, currentUserId } from "./user";

export function deps(): Deps {
  return { kv: getKV(), blob: getBlobStore() };
}

export async function viewer(): Promise<Viewer> {
  return { userId: await currentUserId(), accountsOn: ACCOUNTS_ON };
}

export function requireId(value: string): string {
  if (!isId(value)) throw new HttpError(404, "Not found.");
  return value;
}

export function imageResponse(stream: ReadableStream<Uint8Array>, size: number | null, cache: string): Response {
  return new Response(stream, {
    headers: {
      "Content-Type": "image/jpeg",
      ...(size ? { "Content-Length": String(size) } : {}),
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}
