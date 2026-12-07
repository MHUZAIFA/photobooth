"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi, auditParams, type AuditEntry, type AuditQuery } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { SkeletonList } from "./Skeleton";

const CATEGORIES = [
  { id: "", label: "Everything" },
  { id: "payment", label: "Payments" },
  { id: "account", label: "Accounts and Pro" },
  { id: "content", label: "Strips, booths and gallery" },
  { id: "admin", label: "Admin" },
];

const RANGES = [1, 7, 30, 90];

const detailText = (d: AuditEntry["detail"]) =>
  d
    ? Object.entries(d)
        .filter(([, v]) => v !== null && v !== "")
        .map(([k, v]) => `${k}: ${v}`)
        .join(" · ")
    : "";

/** Who did what and when: payments, account and Pro changes, strips, booths, gallery and admin actions. */
export function AdminAudit() {
  const [query, setQuery] = useState<AuditQuery>({ category: "", days: 7, user: "" });
  const [userInput, setUserInput] = useState("");
  const [items, setItems] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    (q: AuditQuery) =>
      adminApi
        .audit(q)
        .then((r) => {
          setItems(r.items);
          setError(null);
        })
        .catch((e) => setError(errorText(e, "The audit log couldn't load."))),
    [],
  );

  useEffect(() => {
    void load(query);
  }, [load, query]);

  return (
    <section className="admin-audit" aria-labelledby="audit-title">
      <div className="admin-feedback-head">
        <h2 id="audit-title">Audit log</h2>
        <button type="button" className="btn btn-small" onClick={() => void load(query)}>
          Refresh
        </button>
        <a className="btn btn-small" href={`/api/admin/audit?${auditParams(query, "csv")}`} download>
          Download CSV
        </a>
      </div>
      <p className="status">
        Search by email, Clerk user id or reference (u_…) to see one person&apos;s history. Payments are kept for 7 years, account and admin actions for 2,
        strips and booths for 1.
      </p>
      <form
        className="audit-filters"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery((q) => ({ ...q, user: userInput }));
        }}
      >
        <label>
          Show
          <select value={query.category} onChange={(e) => setQuery((q) => ({ ...q, category: e.target.value }))}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          From the last
          <select value={query.days} onChange={(e) => setQuery((q) => ({ ...q, days: Number(e.target.value) }))}>
            {RANGES.map((d) => (
              <option key={d} value={d}>
                {d === 1 ? "day" : `${d} days`}
              </option>
            ))}
          </select>
        </label>
        <label className="audit-user">
          Person
          <input value={userInput} onChange={(e) => setUserInput(e.target.value)} placeholder="email, user_… or u_…" spellCheck={false} />
        </label>
        <button type="submit" className="btn btn-small">
          Search
        </button>
      </form>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {items === null && !error && <SkeletonList rows={4} label="Loading…" />}
      {items?.length === 0 && <p className="empty">Nothing logged for this search.</p>}
      {items && items.length > 0 && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Action</th>
                <th scope="col">Who</th>
                <th scope="col">What</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e, i) => (
                <tr key={`${e.at}-${e.action}-${i}`} data-category={e.category}>
                  <td>{new Date(e.at).toLocaleString()}</td>
                  <td>
                    <code>{e.action}</code>
                  </td>
                  <td>
                    <button type="button" className="audit-actor" onClick={() => (setUserInput(e.actor), setQuery((q) => ({ ...q, user: e.actor })))}>
                      {e.actor}
                    </button>
                    {e.email && (
                      <button type="button" className="audit-email" onClick={() => (setUserInput(e.email!), setQuery((q) => ({ ...q, user: e.email! })))}>
                        {e.email}
                      </button>
                    )}
                  </td>
                  <td>
                    <code>{e.target ?? ""}</code>
                  </td>
                  <td>{detailText(e.detail)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
