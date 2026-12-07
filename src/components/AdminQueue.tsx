"use client";

import { useCallback, useEffect, useState } from "react";
import type { GalleryManageView } from "@/lib/api-types";
import { adminApi } from "@/lib/client/api";
import { ApiError, errorText } from "@/lib/client/request";
import { useToast } from "./Providers";
import { AdminAudit } from "./AdminAudit";
import { AdminFeedback } from "./AdminFeedback";
import { SetupCheckList } from "./SetupCheckList";
import { SkeletonList } from "./Skeleton";

export function AdminQueue() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [items, setItems] = useState<GalleryManageView[]>([]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      setItems((await adminApi.queue()).items);
      setAuthed(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return setAuthed(false);
      toast(errorText(e, "The queue couldn't load."), "error");
    }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await adminApi.login(password);
    } catch (err) {
      return setError(errorText(err, "Sign-in failed."));
    }
    setPassword("");
    toast("Signed in.", "success");
    await load();
  }

  async function decide(id: string, decision: "approve" | "reject") {
    try {
      await adminApi.review(id, decision);
      setItems((xs) => xs.filter((x) => x.id !== id));
      toast(decision === "approve" ? "Approved. It's live in the gallery." : "Rejected and deleted.", "success");
    } catch (e) {
      toast(errorText(e, "That didn't work."), "error");
    }
  }

  if (authed === null) return <SkeletonList rows={4} label="Loading…" />;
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
            await adminApi.logout().catch(() => undefined);
            setAuthed(false);
            toast("Signed out.");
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
      <AdminFeedback />
      <AdminAudit />
      <SetupCheckList />
    </>
  );
}
