"use client";

import { useEffect, useRef, useState } from "react";
import { hasRated, openFeedback } from "../FeedbackWidget";
import { Icon } from "../Icon";

interface Props {
  message: string;
  pro: boolean;
  onClose: () => void;
  onGetPro: () => void;
  /** The public-gallery offer, shown when they choose to share there. */
  gallery: React.ReactNode;
}

/** Shown in the keep sheet once a strip is saved: share it, go Pro, say how it went. */
export function AfterSave({ message, pro, onClose, onGetPro, gallery }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [showGallery, setShowGallery] = useState(false);
  const [rated] = useState(hasRated);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [message]);

  function rate(stars: number) {
    onClose();
    openFeedback(stars);
  }

  return (
    <section ref={ref} className="after-save" aria-labelledby="after-title" role="status">
      <div className="after-head">
        <span className="after-check" aria-hidden="true">
          ✓
        </span>
        <div>
          <h3 id="after-title">{message}</h3>
          <p className="status">Nice work. A couple of things you might like:</p>
        </div>
      </div>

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
      <button type="button" className="btn after-close" onClick={onClose}>
        Close
      </button>
    </section>
  );
}
