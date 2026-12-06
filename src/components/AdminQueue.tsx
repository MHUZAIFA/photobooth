"use client";

import { useCallback, useEffect, useState } from "react";
import type { GalleryManageView } from "@/lib/api-types";
import { SetupCheckList } from "./SetupCheckList";

export function AdminQueue() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [items, setItems] = useState<GalleryManageView[]>([]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/queue", { cache: "no-store" });
    if (res.status === 401) return setAuthed(false);
    setAuthed(true);
    setItems(((await res.json()) as { items: GalleryManageView[] }).items);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) return setError(((await res.json()) as { error?: string }).error ?? "Sign-in failed.");
    setPassword("");
    await load();
  }

  async function decide(id: string, decision: "approve" | "reject") {
    const res = await fetch(`/api/admin/gallery/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) setItems((xs) => xs.filter((x) => x.id !== id));
  }

  if (authed === null) return <p className="status">Loading…</p>;
  if (!authed)
    return (
      <form onSubmit={login} className="card glass" style={{ maxWidth: 420 }}>
        <div className="field">
          <label htmlFor="admin-pw">Moderator password</label>
          <input id="admin-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary" type="submit">
          Sign in
        </button>
      </form>
    );

  return (
    <>
      <div className="btn-row" style={{ marginBottom: "1.5rem" }}>
        <span className="status">{items.length} waiting</span>
        <button type="button" className="btn btn-small" onClick={() => load()}>
          Refresh
        </button>
        <button
          type="button"
          className="btn btn-small btn-quiet"
          onClick={async () => {
            await fetch("/api/admin/login", { method: "DELETE" });
            setAuthed(false);
          }}
        >
          Sign out
        </button>
      </div>
      {items.length === 0 ? (
        <p className="empty">Nothing to review. Lovely.</p>
      ) : (
        <div className="grid-3">
          {items.map((it) => (
            <article key={it.id} className="card glass" style={{ display: "grid", gap: "0.75rem" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/gallery/${it.id}/image`} alt={`Submission ${it.caption}`} style={{ maxHeight: 360, width: "auto", margin: "0 auto" }} />
              <p style={{ margin: 0 }}>
                <strong>{it.caption || "No caption"}</strong>
                <br />
                <small className="muted">
                  {new Date(it.createdAt).toLocaleString()} · consent: {it.consent.b === null ? "one device" : "both people"}
                </small>
              </p>
              <div className="btn-row">
                <button type="button" className="btn btn-small btn-primary" onClick={() => decide(it.id, "approve")}>
                  Approve
                </button>
                <button type="button" className="btn btn-small" onClick={() => decide(it.id, "reject")}>
                  Reject &amp; delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <SetupCheckList />
    </>
  );
}
