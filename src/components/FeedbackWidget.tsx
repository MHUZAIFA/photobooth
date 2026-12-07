"use client";

import { celebrate } from "@/lib/client/feel";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { feedbackApi } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { storage } from "@/lib/client/storage";

const OPEN_EVENT = "sbs:open-feedback";
const RATED_KEY = "sbs-rated";
export const RATED_EVENT = "sbs:rated";

/** True once this device has sent a rating, so we stop asking for one. */
export const hasRated = () => storage.read(RATED_KEY) === "1";

/** Opens the feedback panel from anywhere, optionally with a star rating already chosen. */
export function openFeedback(rating?: number) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: rating }));
}

const STAR_WORDS = ["Poor", "Fair", "Good", "Great", "Loved it"];

type Stage ="closed" | "open" | "sending" | "thanks";

/** Star rating + short note, docked bottom-right. Sent to the team by email. */
export function FeedbackWidget() {
  const pathname = usePathname();
  const [stage, setStage] = useState<Stage>("closed");
  const [nudge, setNudge] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const onOpen = (e: Event) => {
      const stars = (e as CustomEvent<number | undefined>).detail;
      if (stars) setRating(stars);
      setNudge(true);
      setStage("open");
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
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
    if (!email.trim()) {
      setError("Add your email so we can reply.");
      return;
    }
    setStage("sending");
    setError(null);
    try {
      await feedbackApi.send({ rating, message, email, page: pathname || "/", website: "" });
      storage.write(RATED_KEY, "1");
      if (rating >= 4) void celebrate(null);
      window.dispatchEvent(new Event(RATED_EVENT));
      setStage("thanks");
      setTimeout(() => {
        setStage("closed");
        setRating(0);
        setMessage("");
        setEmail("");
      }, 2600);
    } catch (err) {
      setError(errorText(err, "Couldn't send. Try again."));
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
              <fieldset className="stars" onMouseLeave={() => setHover(0)}>
                <legend className="visually-hidden">Your rating, 1 to 5 stars</legend>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className={n <= shown ? "on" : undefined} onMouseEnter={() => setHover(n)}>
                    <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
                    <span aria-hidden="true">★</span>
                    <span className="visually-hidden">
                      {n} star{n > 1 ? "s" : ""}
                    </span>
                  </label>
                ))}
                <span className={`stars-caption${hover && hover !== rating ? " is-preview" : ""}`} aria-hidden="true">
                  {shown ? `${shown}/5 · ${STAR_WORDS[shown - 1]}` : "Tap a star"}
                </span>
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
                Your email
              </label>
              <input
                id="fb-email"
                type="email"
                required
                autoComplete="email"
                placeholder="Your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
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
