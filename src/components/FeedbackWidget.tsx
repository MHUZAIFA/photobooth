"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

const ASKED_KEY = "sbs-feedback-asked";
/** Fired by the booth when someone downloads, shares or prints a strip. */
export const STRIP_SAVED_EVENT = "sbs:strip-saved";

type Stage = "closed" | "open" | "sending" | "thanks";

/** Star rating + short note, docked bottom-right. Sent to the team by email. */
export function FeedbackWidget() {
  const pathname = usePathname();
  const [stage, setStage] = useState<Stage>("closed");
  const [nudge, setNudge] = useState(false);
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // After someone saves their first strip, ask once (per device) how it went.
  useEffect(() => {
    const onSaved = () => {
      try {
        if (localStorage.getItem(ASKED_KEY)) return;
        localStorage.setItem(ASKED_KEY, "1");
      } catch {
        return;
      }
      setTimeout(() => {
        setNudge(true);
        setStage("open");
      }, 1200);
    };
    window.addEventListener(STRIP_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(STRIP_SAVED_EVENT, onSaved);
  }, []);

  useEffect(() => {
    if (stage !== "open") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setStage("closed");
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [stage]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) {
      setError("Pick a star rating first.");
      return;
    }
    setStage("sending");
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, message, email, page: pathname || "/", website: "" }),
      });
      if (!res.ok) throw new Error(((await res.json()) as { error?: string }).error ?? "Couldn't send.");
      setStage("thanks");
      setTimeout(() => {
        setStage("closed");
        setRating(0);
        setMessage("");
        setEmail("");
      }, 2600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send. Try again.");
      setStage("open");
    }
  }

  if (pathname?.startsWith("/admin")) return null;
  const onAppScreen = pathname?.startsWith("/booth") || pathname?.startsWith("/s/");
  if (onAppScreen && stage === "closed") return null;

  return (
    <div className="feedback">
      {stage === "closed" ? (
        <button type="button" className="feedback-tab" onClick={() => setStage("open")} aria-haspopup="dialog">
          <span aria-hidden="true">★</span> Rate us
        </button>
      ) : (
        <div className="feedback-panel glass" role="dialog" aria-labelledby={titleId} ref={panelRef}>
          {stage === "thanks" ? (
            <p className="feedback-thanks" role="status">
              Thank you! A real person reads every one.
            </p>
          ) : (
            <form onSubmit={send}>
              <div className="feedback-head">
                <h2 id={titleId}>{nudge ? "How did your strip turn out?" : "How are we doing?"}</h2>
                <button type="button" className="feedback-close" onClick={() => setStage("closed")} aria-label="Close feedback">
                  ×
                </button>
              </div>
              <fieldset className="stars">
                <legend className="visually-hidden">Your rating, 1 to 5 stars</legend>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className={n <= rating ? "on" : undefined}>
                    <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
                    <span aria-hidden="true">★</span>
                    <span className="visually-hidden">
                      {n} star{n > 1 ? "s" : ""}
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className="visually-hidden" htmlFor="fb-message">
                Anything we should know?
              </label>
              <textarea
                id="fb-message"
                rows={3}
                maxLength={2000}
                placeholder="Anything we should know? (optional)"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <label className="visually-hidden" htmlFor="fb-email">
                Your email, if you&apos;d like a reply
              </label>
              <input
                id="fb-email"
                type="email"
                autoComplete="email"
                placeholder="Email, if you'd like a reply (optional)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {/* Honeypot for bots; hidden from people and screen readers. */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
              {error && (
                <p className="error-text" role="alert">
                  {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary btn-small" disabled={stage === "sending"}>
                {stage === "sending" ? "Sending…" : "Send"}
              </button>
              <p className="feedback-note">Goes straight to the people who make Side by Side. No mailing lists.</p>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
