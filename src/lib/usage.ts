import { isFilterId } from "./filters";
import { isFrameId } from "./frames";
import { isLayoutId } from "./layouts";

/**
 * Anonymous usage counts. Each event is a field name like "visit" or "layout:classic-strip";
 * the server only adds one to a daily total. Nothing identifies the person.
 */
export const USAGE_ROUTES = ["/", "/booth", "/poses", "/gallery", "/pro", "/album", "/feedback", "/privacy", "/terms", "/s", "/c", "/other"] as const;

export const STRIP_WAYS = [
  { id: "download", label: "Downloaded" },
  { id: "share", label: "Shared from phone" },
  { id: "print", label: "Printed" },
  { id: "phone", label: "Sent to phone (QR)" },
  { id: "album", label: "Saved to album" },
] as const;

export const BOOTH_MODES = [
  { id: "together", label: "Together (one device)" },
  { id: "apart", label: "Apart (shared booth)" },
] as const;

export function usageRoute(pathname: string): string {
  const top = `/${pathname.split("/")[1] ?? ""}`;
  return (USAGE_ROUTES as readonly string[]).includes(top) ? top : "/other";
}

const has = (list: readonly { id: string }[], v: string) => list.some((x) => x.id === v);

export function isUsageField(field: string): boolean {
  if (field === "visit" || field === "booth" || field === "pro") return true;
  const i = field.indexOf(":");
  if (i < 0) return false;
  const v = field.slice(i + 1);
  switch (field.slice(0, i)) {
    case "view":
      return (USAGE_ROUTES as readonly string[]).includes(v);
    case "strip":
      return has(STRIP_WAYS, v);
    case "mode":
      return has(BOOTH_MODES, v);
    case "layout":
      return isLayoutId(v);
    case "frame":
      return isFrameId(v);
    case "filter":
      return isFilterId(v);
    default:
      return false;
  }
}
