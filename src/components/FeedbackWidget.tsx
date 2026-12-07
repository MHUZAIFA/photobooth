"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FeedbackForm } from "./FeedbackForm";

export { hasRated, RATED_EVENT } from "./FeedbackForm";

const OPEN_EVENT = "sbs:open-feedback";

/** Opens the feedback panel from anywhere, optionally with a star rating already chosen. */
export function openFeedback(rating?: number) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: rating }));
}

/** "Rate us" tab docked bottom-right. The panel stays mounted once opened, so a half-written note survives closing it. */
export function FeedbackWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [preset, setPreset] = useState<{ rating: number; at: number } | null>(null);
  const tabRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  const show = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    setMounted(true);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => tabRef.current?.focus());
  }, []);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const stars = (e as CustomEvent<number | undefined>).detail;
      if (stars) setPreset({ rating: stars, at: Date.now() });
      setNudge(true);
      show();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [show]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  function sent() {
    closeTimer.current = window.setTimeout(() => {
      setOpen(false);
      setMounted(false);
      setNudge(false);
      setPreset(null);
    }, 3200);
  }

  if (pathname?.startsWith("/admin") || pathname === "/feedback") return null;
  const onAppScreen = pathname?.startsWith("/booth") || pathname?.startsWith("/s/");

  return (
    <div className="feedback">
      {!open && !onAppScreen && (
        <button ref={tabRef} type="button" className="feedback-tab" onClick={show} aria-haspopup="dialog">
          <span aria-hidden="true">★</span> Rate us
        </button>
      )}
      {mounted && (
        <div className="feedback-panel glass" role="dialog" aria-label="Send feedback" hidden={!open}>
          <FeedbackForm key={preset?.at ?? 0} variant="panel" initialRating={preset?.rating} nudge={nudge} onClose={close} onSent={sent} />
        </div>
      )}
    </div>
  );
}
