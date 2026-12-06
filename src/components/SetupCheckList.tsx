"use client";

import { useState } from "react";
import type { SetupCheck } from "@/lib/api-types";
import { adminApi } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { useToast } from "./Providers";

const MARK = { ok: "✓", warn: "!", missing: "✕" } as const;

export function SetupCheckList() {
  const [checks, setChecks] = useState<SetupCheck[] | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function run() {
    setBusy(true);
    try {
      setChecks((await adminApi.setup()).checks);
    } catch (e) {
      toast(errorText(e, "The setup check failed."), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="setup-check" aria-labelledby="setup-title">
      <div className="btn-row">
        <h2 id="setup-title">Setup check</h2>
        <button type="button" className="btn btn-small" onClick={run} disabled={busy}>
          {busy ? "Checking…" : checks ? "Check again" : "Run check"}
        </button>
      </div>
      {checks && (
        <ul className="setup-list">
          {checks.map((c) => (
            <li key={c.label} className={c.state}>
              <span className="setup-mark" aria-label={c.state}>
                {MARK[c.state]}
              </span>
              <strong>{c.label}</strong>
              <span className="muted">{c.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
