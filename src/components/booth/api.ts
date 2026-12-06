import type {
  CreateSessionResponse,
  GalleryReceipt,
  PoseGuideStatus,
  SessionView,
  StripSettings,
} from "@/lib/api-types";
import type { Crop } from "@/lib/geometry";
import type { Role } from "@/lib/layouts";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      cache: "no-store",
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    });
  } catch {
    throw new ApiError(0, "You seem to be offline. Check your connection and try again.");
  }
  if (!res.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // keep the generic message
    }
    throw new ApiError(res.status, message);
  }
  const type = res.headers.get("content-type") ?? "";
  return (type.includes("application/json") ? res.json() : res.blob()) as Promise<T>;
}

const jsonHeaders = { "Content-Type": "application/json" };

/* ---------------- Shared booth credentials, kept only on this device ---------------- */

export interface StoredBooth {
  token: string;
  role: Role;
  /** Only the creator keeps the friend's link, so they can send it again. */
  guestToken?: string;
  galleryToken?: string;
}

const storeKey = (id: string) => `sbs-booth:${id}`;

export function saveBooth(id: string, data: StoredBooth) {
  try {
    localStorage.setItem(storeKey(id), JSON.stringify(data));
  } catch {
    // Storage blocked: the link in the address bar still works this visit.
  }
}

export function loadBooth(id: string): StoredBooth | null {
  try {
    const raw = localStorage.getItem(storeKey(id));
    return raw ? (JSON.parse(raw) as StoredBooth) : null;
  } catch {
    return null;
  }
}

export function forgetBooth(id: string) {
  try {
    localStorage.removeItem(storeKey(id));
  } catch {
    // ignore
  }
}

/** Tokens travel in the URL fragment (#k=...), which browsers never send to servers or in referrers. */
export function guestLink(origin: string, id: string, guestToken: string) {
  return `${origin}/s/${id}#k=${encodeURIComponent(guestToken)}`;
}

/* ---------------- Session calls ---------------- */

export const sessionApi = {
  create: (layoutId: string, settings: StripSettings) =>
    call<CreateSessionResponse>("/api/sessions", { method: "POST", headers: jsonHeaders, body: JSON.stringify({ layoutId, settings }) }),
  get: (id: string, token: string) => call<SessionView>(`/api/sessions/${id}`, { token }),
  updateSettings: (id: string, token: string, patch: Partial<StripSettings>) =>
    call<SessionView>(`/api/sessions/${id}`, { method: "PATCH", token, headers: jsonHeaders, body: JSON.stringify(patch) }),
  destroy: (id: string, token: string) => call<{ deleted: boolean }>(`/api/sessions/${id}`, { method: "DELETE", token }),
  upload: (id: string, token: string, index: number, blob: Blob) =>
    call<{ version: string; crop: Crop }>(`/api/sessions/${id}/slots/${index}`, {
      method: "PUT",
      token,
      headers: { "Content-Type": "image/jpeg" },
      body: blob,
    }),
  setCrop: (id: string, token: string, index: number, crop: Crop) =>
    call<{ ok: true }>(`/api/sessions/${id}/slots/${index}`, { method: "PATCH", token, headers: jsonHeaders, body: JSON.stringify(crop) }),
  clear: (id: string, token: string, index: number) =>
    call<{ ok: true }>(`/api/sessions/${id}/slots/${index}`, { method: "DELETE", token }),
  photo: (id: string, token: string, index: number) => call<Blob>(`/api/sessions/${id}/slots/${index}`, { token }),
  galleryPreview: (id: string, token: string) => call<Blob>(`/api/sessions/${id}/gallery`, { token }),
  gallerySubmit: (id: string, token: string, jpeg: Blob) =>
    call<GalleryReceipt>(`/api/sessions/${id}/gallery`, {
      method: "POST",
      token,
      headers: { "Content-Type": "image/jpeg", "x-gallery-consent": "i-agree" },
      body: jpeg,
    }),
  galleryConsent: (id: string, token: string) =>
    call<GalleryReceipt>(`/api/sessions/${id}/gallery`, { method: "PUT", token, headers: { "x-gallery-consent": "i-agree" } }),
  galleryDecline: (id: string, token: string) => call<{ removed: true }>(`/api/sessions/${id}/gallery`, { method: "DELETE", token }),
};

export const galleryApi = {
  submit: (jpeg: Blob, caption: string) =>
    call<GalleryReceipt>("/api/gallery", {
      method: "POST",
      headers: { "Content-Type": "image/jpeg", "x-gallery-consent": "everyone-agreed", "x-caption": encodeURIComponent(caption) },
      body: jpeg,
    }),
};

export async function startCheckout(): Promise<void> {
  const { url } = await call<{ url: string }>("/api/checkout", { method: "POST" });
  window.location.assign(url);
}

export const poseGuideApi = {
  status: () => call<PoseGuideStatus>("/api/pose-guide"),
  unlock: (poseId: string) =>
    call<PoseGuideStatus>("/api/pose-guide", { method: "POST", headers: jsonHeaders, body: JSON.stringify({ poseId }) }),
};
