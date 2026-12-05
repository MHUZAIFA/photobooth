"use client";

import { useEffect, useRef, useState } from "react";
import type { GalleryManageView } from "@/lib/api-types";
import { isId } from "@/lib/ids";
import { loadReceipts, manageLink, removeReceipt, saveReceipt, type StoredReceipt } from "@/lib/receipts";
import { useToast } from "./Providers";

interface Row {
  receipt: StoredReceipt;
  view: GalleryManageView | null;
  image: string | null;
}

const STATUS: Record<GalleryManageView["status"], string> = {
  awaiting: "Waiting for your booth partner to agree",
  pending: "Waiting for a moderator",
  approved: "Live in the gallery",
};

async function fetchRow(r: StoredReceipt): Promise<Row> {
  const headers = { Authorization: `Bearer ${r.manageToken}` };
  const res = await fetch(`/api/gallery/${r.entryId}`, { headers, cache: "no-store" });
  if (!res.ok) return { receipt: r, view: null, image: null };
  const view = (await res.json()) as GalleryManageView;
  const img = await fetch(`/api/gallery/${r.entryId}/image`, { headers, cache: "no-store" });
  return { receipt: r, view, image: img.ok ? URL.createObjectURL(await img.blob()) : null };
}

export function MyGalleryStrips() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    // A take-down link carries its key in the #fragment; save it locally, then clean the URL.
    const p = new URLSearchParams(window.location.hash.slice(1));
    const e = p.get("e");
    const t = p.get("t");
    if (e && t && isId(e)) {
      saveReceipt({ entryId: e, manageToken: t });
      history.replaceState(null, "", window.location.pathname);
    }
    let cancelled = false;
    Promise.all(loadReceipts().map(fetchRow)).then((r) => !cancelled && setRows(r));
    return () => {
      cancelled = true;
    };
  }, []);

  const urls = useRef<string[]>([]);
  useEffect(() => {
    rows?.forEach((r) => r.image && !urls.current.includes(r.image) && urls.current.push(r.image));
  }, [rows]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function withdraw(row: Row) {
    const res = await fetch(`/api/gallery/${row.receipt.entryId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${row.receipt.manageToken}` },
    });
    if (res.ok || res.status === 404) {
      removeReceipt(row.receipt.entryId);
      setRows((rs) => rs?.filter((r) => r !== row) ?? null);
      toast("Taken down and deleted.");
    } else toast("Couldn't take it down. Please try again.", "error");
  }

  if (rows === null) return <p className="status" role="status">Checking your strips…</p>;
  if (rows.length === 0)
    return (
      <div className="empty card">
        <p>
          No gallery strips are saved on this device. If you shared one from another phone or laptop, open the private
          take-down link you copied then; it will show up here.
        </p>
      </div>
    );

  return (
    <div className="grid-3">
      {rows.map((row) => (
        <article key={row.receipt.entryId} className="card" style={{ display: "grid", gap: "0.75rem" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {row.image && <img src={row.image} alt="Your shared strip" style={{ maxHeight: 280, width: "auto", margin: "0 auto" }} />}
          <p style={{ margin: 0 }}>
            <strong>{row.view ? STATUS[row.view.status] : "Already removed"}</strong>
          </p>
          {row.view ? (
            <div className="btn-row">
              <button type="button" className="btn btn-small btn-primary" onClick={() => withdraw(row)}>
                Take it down
              </button>
              <button
                type="button"
                className="btn btn-small"
                onClick={() =>
                  navigator.clipboard
                    .writeText(manageLink(window.location.origin, row.receipt.entryId, row.receipt.manageToken))
                    .then(() => toast("Private link copied."))
                }
              >
                Copy private link
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                removeReceipt(row.receipt.entryId);
                setRows((rs) => rs?.filter((r) => r !== row) ?? null);
              }}
            >
              Forget it
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
