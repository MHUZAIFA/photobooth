export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface RequestOptions extends RequestInit {
  token?: string;
}

const OFFLINE = "You seem to be offline. Check your connection and try again.";
const GENERIC = "Something went wrong. Please try again.";

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error || GENERIC;
  } catch {
    return GENERIC;
  }
}

/** Fetches our own API. JSON responses are parsed; anything else comes back as a Blob. */
export async function request<T>(path: string, { token, headers, ...rest }: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      cache: "no-store",
      ...rest,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    });
  } catch {
    throw new ApiError(0, OFFLINE);
  }
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  const type = res.headers.get("content-type") ?? "";
  return (type.includes("application/json") ? res.json() : res.blob()) as Promise<T>;
}

export function jsonBody(method: "POST" | "PUT" | "PATCH", body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export function jpegBody(method: "POST" | "PUT", jpeg: Blob, headers: Record<string, string> = {}): RequestInit {
  return { method, headers: { "Content-Type": "image/jpeg", ...headers }, body: jpeg };
}

export function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
