/**
 * Anonymous usage counts: each event adds one to a daily total on the server.
 * No ids or cookies are sent. Browsers asking not to be tracked send nothing.
 */
const queue: string[] = [];
let timer: number | undefined;
let listening = false;

function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === "1";
}

function flush() {
  window.clearTimeout(timer);
  if (!queue.length) return;
  const body = JSON.stringify({ e: queue.splice(0, 40) });
  const sent = navigator.sendBeacon?.("/api/usage", new Blob([body], { type: "application/json" }));
  if (!sent) void fetch("/api/usage", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => undefined);
  if (queue.length) flush();
}

export function track(...events: string[]) {
  if (typeof window === "undefined" || optedOut()) return;
  queue.push(...events);
  if (!listening) {
    listening = true;
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  }
  window.clearTimeout(timer);
  timer = window.setTimeout(flush, 2000);
}
