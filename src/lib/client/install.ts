import { useSyncExternalStore } from "react";
import { storage } from "./storage";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** "native": the browser has its own install dialog. "ios": Safari's Share → Add to Home Screen. */
export type InstallWay = "native" | "ios" | null;

const DISMISS_KEY = "sbs-install-dismissed";
const QUIET_DAYS = 14;
const MAX_DISMISSALS = 3;
const SHOW_EVENT = "sbs:install-show";

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// Registered as soon as this module loads, because Chrome can fire the event before React mounts.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    emit();
  });
}

export function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
const inAppBrowser = () => /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|Twitter/i.test(navigator.userAgent);
/** Phones and tablets, iPads included (they report themselves as Macs). */
export const isHandheld = () => window.matchMedia("(pointer: coarse)").matches || isIos();

function way(): InstallWay {
  if (installed || isStandalone()) return null;
  if (deferred) return "native";
  if (isIos() && !inAppBrowser()) return "ios";
  return null;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export function useInstallWay(): InstallWay {
  return useSyncExternalStore(subscribe, way, () => null);
}

/** Opens the browser's own install dialog. Returns whether the person said yes. */
export async function installNow(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  emit();
  return outcome === "accepted";
}

interface Dismissals {
  at: number;
  count: number;
}

/** Not right after the person said "Not now", and never again after a few no's. */
export function mayOffer(): boolean {
  const d = storage.readJson<Dismissals | null>(DISMISS_KEY, null);
  if (!d) return true;
  return d.count < MAX_DISMISSALS && Date.now() - d.at > QUIET_DAYS * 86_400_000;
}

export function rememberDismissal() {
  const d = storage.readJson<Dismissals | null>(DISMISS_KEY, null);
  storage.writeJson(DISMISS_KEY, { at: Date.now(), count: (d?.count ?? 0) + 1 });
}

/** Ask for the install card now, e.g. right after someone saves a strip, or from the account menu. */
export function offerInstall(force = false) {
  window.dispatchEvent(new CustomEvent(SHOW_EVENT, { detail: { force } }));
}

export function onOfferInstall(cb: (force: boolean) => void) {
  const handler = (e: Event) => cb(Boolean((e as CustomEvent<{ force?: boolean }>).detail?.force));
  window.addEventListener(SHOW_EVENT, handler);
  return () => window.removeEventListener(SHOW_EVENT, handler);
}
