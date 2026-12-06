import { storage } from "./storage";

export type Haptic = "tap" | "select" | "shutter" | "success" | "error" | "celebrate";

const PATTERNS: Record<Haptic, number | number[]> = {
  tap: 8,
  select: 5,
  shutter: [14, 30, 8],
  success: [10, 50, 18],
  error: [30, 60, 30],
  celebrate: [12, 40, 12, 40, 28],
};

const PULSES: Record<Haptic, number> = { tap: 1, select: 1, shutter: 1, success: 2, error: 3, celebrate: 3 };

let iosSwitch: HTMLLabelElement | null = null;

/** iOS Safari has no vibrate API, but toggling a native switch input gives a light tick (iOS 18+). */
function iosTick() {
  if (!iosSwitch) {
    iosSwitch = document.createElement("label");
    iosSwitch.setAttribute("aria-hidden", "true");
    iosSwitch.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    iosSwitch.append(input);
    document.body.append(iosSwitch);
  }
  iosSwitch.click();
}

/** A short buzz on phones that support it; does nothing elsewhere. */
export function haptic(kind: Haptic = "tap") {
  if (typeof window === "undefined") return;
  if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
    navigator.vibrate(PATTERNS[kind]);
    return;
  }
  if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
  for (let i = 0; i < PULSES[kind]; i++) setTimeout(iosTick, i * 90);
}

const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A burst of confetti from a point on screen (or the middle), loaded only when needed. */
export async function celebrate(from?: Element | null, size: "small" | "big" = "small") {
  haptic(size === "big" ? "celebrate" : "success");
  if (calm()) return;
  const { default: confetti } = await import("canvas-confetti");
  const r = from?.getBoundingClientRect();
  const origin = r ? { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight } : { x: 0.5, y: 0.6 };
  const colors = ["#ffd84d", "#ff8a65", "#7cc4ff", "#a5d6a7", "#f48fb1"];
  const base = { origin, colors, disableForReducedMotion: true, zIndex: 2147483000, scalar: 0.9, ticks: 160 };
  if (size === "small") {
    void confetti({ ...base, particleCount: 46, spread: 70, startVelocity: 32 });
    return;
  }
  void confetti({ ...base, particleCount: 90, spread: 100, startVelocity: 45 });
  setTimeout(() => void confetti({ ...base, particleCount: 60, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } }), 220);
  setTimeout(() => void confetti({ ...base, particleCount: 60, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } }), 380);
}

const MADE_KEY = "sbs-strips-made";
const MILESTONES = [1, 3, 5, 10, 25, 50, 100];

/** Counts each finished strip on this device and names the milestones worth a cheer. */
export function countStrip(): { total: number; milestone: string | null } {
  const total = Number(storage.read(MADE_KEY) ?? 0) + 1;
  storage.write(MADE_KEY, String(total));
  if (!MILESTONES.includes(total)) return { total, milestone: null };
  return { total, milestone: total === 1 ? "Your very first strip!" : `That's strip number ${total}. You're on a roll.` };
}
