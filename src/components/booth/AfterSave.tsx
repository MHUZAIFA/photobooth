"use client";

import { useEffect, useRef, useState } from "react";
import { celebrate, haptic } from "@/lib/client/feel";
import { hasRated, openFeedback, RATED_EVENT } from "../FeedbackWidget";
import { Icon } from "../Icon";

interface Props {
  /** What just happened. Without one, this is the standing list shown on desktop. */
  message: string | null;
  /** A cheer for a round number of strips, like the first or the tenth. */
  milestone?: string | null;
  /** Goes up each time a strip is newly kept, which sets off a celebration. */
  cheer?: number;
  pro: boolean;
  onClose?: () => void;
  onGetPro: () => void;
  /** The public-gallery offer, shown when they choose to share there. */
  gallery: React.ReactNode;
}

/** Share it, go Pro, say how it went: after a save in the phone sheet, and always below the actions on desktop. */
export function AfterSave({ message, milestone = null, cheer = 0, pro, onClose, onGetPro, gallery }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [showGallery, setShowGallery] = useState(false);
  const [rated, setRated] = useState(hasRated);
  const checkRef = useRef<HTMLSpanElement>(null);
  const cheered = useRef(0);
  useEffect(() => {
    if (cheer === 0 || cheer === cheered.current) return;
    cheered.current = cheer;
    void celebrate(checkRef.current, milestone ? "big" : "small");
  }, [cheer, milestone]);
  useEffect(() => {
    if (message) ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [message]);
  useEffect(() => {
    const onRated = () => setRated(true);
    window.addEventListener(RATED_EVENT, onRated);
    return () => window.removeEventListener(RATED_EVENT, onRated);
  }, []);

  function rate(stars: number) {
    haptic("select");
    onClose?.();
    openFeedback(stars);
  }

  return (
    <section ref={ref} className={`after-save${message ? "" : " is-standing"}`} aria-label={message ?? "More you can do"}>
      {message && (
        <div className="after-head" role="status">
          <span ref={checkRef} className="after-check" aria-hidden="true">
            ✓
          </span>
          <div>
            <h3>{message}</h3>
            {milestone && <p className="after-milestone">{milestone}</p>}
            <p className="status">Nice work. A couple of things you might like:</p>
          </div>
        </div>
      )}

      <div className="after-list">
        <section className="after-item">
          <span className="finish-icon">
            <Icon name="gallery" size={22} />
          </span>
          <div>
            <h3>Share it on the public gallery</h3>
            <p className="status">A moderator checks every strip first, and you can take it down any time.</p>
            {showGallery ? (
              gallery
            ) : (
              <button type="button" className="btn btn-small" onClick={() => setShowGallery(true)}>
                Offer to the gallery
              </button>
            )}
          </div>
        </section>

        {!pro && (
          <section className="after-item">
            <span className="finish-icon">
              <Icon name="star" size={22} />
            </span>
            <div>
              <h3>Get Pro</h3>
              <p className="status">No credit line, plus every layout, frame and font. One payment, all your devices.</p>
              <button type="button" className="btn btn-small btn-primary" onClick={onGetPro}>
                See Pro
              </button>
            </div>
          </section>
        )}

        {!rated && (
          <section className="after-item">
            <span className="finish-icon">
              <Icon name="heart" size={22} />
            </span>
            <div>
              <h3 id="rate-title">How did it go?</h3>
              <div className="after-stars" role="group" aria-labelledby="rate-title">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => rate(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`}>
                    ★
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
      {onClose && (
        <button type="button" className="btn after-close" onClick={onClose}>
          Close
        </button>
      )}
    </section>
  );
}
