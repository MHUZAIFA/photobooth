"use client";

import { useEffect, useState } from "react";
import type { FeedbackItem } from "@/lib/api-types";
import { adminApi } from "@/lib/client/api";
import { topicLabel } from "@/lib/feedbackTopics";
import { errorText } from "@/lib/client/request";
import { SkeletonList } from "./Skeleton";

const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** The latest ratings and notes from the feedback form, newest first. */
export function AdminFeedback() {
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    adminApi
      .feedback()
      .then((r) => {
        setItems(r.items);
        setError(null);
      })
      .catch((e) => setError(errorText(e, "Feedback couldn't load.")));

  useEffect(() => {
    void load();
  }, []);

  const average = items?.length ? items.reduce((sum, f) => sum + f.rating, 0) / items.length : null;

  return (
    <section className="admin-feedback" aria-labelledby="feedback-title">
      <div className="admin-feedback-head">
        <h2 id="feedback-title">Feedback</h2>
        {average !== null && (
          <span className="status">
            {average.toFixed(1)} average from {items!.length} rating{items!.length > 1 ? "s" : ""}
          </span>
        )}
        <button type="button" className="btn btn-small" onClick={() => void load()}>
          Refresh
        </button>
      </div>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {items === null && !error && <SkeletonList rows={4} label="Loading…" />}
      {items?.length === 0 && <p className="empty">No feedback yet.</p>}
      {items && items.length > 0 && (
        <ul className="feedback-list">
          {items.map((f) => (
            <li key={`${f.createdAt}-${f.rating}-${f.page}`}>
              <div className="feedback-meta">
                <span className="feedback-stars" aria-label={`${f.rating} out of 5 stars`}>
                  {stars(f.rating)}
                </span>
                <span className="status">
                  {new Date(f.createdAt).toLocaleString()} · {f.page}
                </span>
              </div>
              {f.topics && f.topics.length > 0 && <p className="feedback-topics">{f.topics.map(topicLabel).join(" · ")}</p>}
              {f.message ? <p>{f.message}</p> : <p className="muted">No message.</p>}
              {f.email && (
                <a className="status" href={`mailto:${f.email}`}>
                  {f.email}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
