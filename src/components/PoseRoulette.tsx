"use client";

import { useState } from "react";
import { POSES, randomPoses, type Pose } from "@/lib/poses";

/** Deals four random poses, a ready-made plan for one strip. */
export function PoseRoulette() {
  // Start from a fixed hand so server and browser render the same thing.
  const [hand, setHand] = useState<Pose[]>(() => POSES.filter((p) => p.group === "classics").slice(0, 4));
  const [round, setRound] = useState(0);

  return (
    <div className="card glass">
      <h2 style={{ marginBottom: "0.25rem" }}>Pick four for me</h2>
      <p className="muted">Can&apos;t decide? Get four random poses and take them in order.</p>
      <ol className="roulette" aria-live="polite" aria-label={`Round ${round + 1}`}>
        {hand.map((p, i) => (
          <li key={`${round}-${p.id}`}>
            <span className="n">frame {i + 1}</span>
            <strong>{p.title}</strong>
            <span className="how">{p.how}</span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          setHand(randomPoses(4));
          setRound((r) => r + 1);
        }}
      >
        Pick four more
      </button>
    </div>
  );
}
