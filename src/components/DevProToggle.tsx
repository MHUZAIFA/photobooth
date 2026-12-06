"use client";

import { useState } from "react";
import { usePro } from "./Providers";

export function DevProToggle() {
  const { pro, loaded, refresh } = usePro();
  const [busy, setBusy] = useState(false);
  if (process.env.NODE_ENV !== "development" || !loaded) return null;

  async function flip() {
    setBusy(true);
    try {
      await fetch("/api/dev/pro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pro: !pro }),
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <label className="dev-pro-toggle switch" title="Development only. Not shown in production.">
      <input type="checkbox" checked={pro} onChange={flip} disabled={busy} />
      <span>
        <small>DEV</small> Pro {pro ? "on" : "off"}
      </span>
    </label>
  );
}
