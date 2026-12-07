"use client";

import { useEffect, useState } from "react";
import type { GalleryManageView } from "@/lib/api-types";
import { galleryApi } from "@/lib/client/api";
import { ApiError } from "@/lib/client/request";
import { useCopy } from "@/hooks/useCopy";
import { isId } from "@/lib/ids";
import { loadReceipts, manageLink, removeReceipt, saveReceipt, type StoredReceipt } from "@/lib/receipts";
import { useToast } from "./Providers";
import { Loading, Skeleton, SkeletonButton } from "./Skeleton";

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
  const view = await galleryApi.manage(r.entryId, r.manageToken).catch(() => null);
  if (!view) return { receipt: r, view: null, image: null };
  const image = await galleryApi.image(r.entryId, r.manageToken).catch(() => null);
  return { receipt: r, view, image: image ? URL.createObjectURL(image) : null };
}

export function MyGalleryStrips() {
  const toast = useToast();
  const copy = useCopy();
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

  async function withdraw(row: Row) {
    try {
      await galleryApi.withdraw(row.receipt.entryId, row.receipt.manageToken);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) return toast("Couldn't take it down. Please try again.", "error");
    }
    removeReceipt(row.receipt.entryId);
    setRows((rs) => rs?.filter((r) => r !== row) ?? null);
    toast("Taken down and deleted.", "success");
  }

  if (rows === null)
    return (
      <Loading label="Checking your strips…" className="grid-3">
        {[0, 1, 2].map((i) => (
          <article key={i} className="card glass" style={{ display: "grid", gap: "0.75rem" }} aria-hidden="true">
            <Skeleton width={94} height={280} radius={3} style={{ margin: "0 auto" }} />
            <p style={{ margin: 0 }}>
              <Skeleton width="55%" className="skeleton-text" />
            </p>
            <div className="btn-row">
              <SkeletonButton className="btn btn-small btn-primary" width={110} />
              <SkeletonButton className="btn btn-small" width={140} />
            </div>
          </article>
        ))}
      </Loading>
    );
  if (rows.length === 0)
    return (
      <div className="empty card">
        <p>
          No gallery strips are saved on this device. If you shared one from another phone or laptop, open the private take-down link you copied then; it will
          show up here.
        </p>
      </div>
    );

  return (
    <div className="grid-3">
      {rows.map((row) => (
        <article key={row.receipt.entryId} className="card glass" style={{ display: "grid", gap: "0.75rem" }}>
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
                onClick={() => copy(manageLink(window.location.origin, row.receipt.entryId, row.receipt.manageToken), "Private link copied.")}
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
                toast("Forgotten on this device.");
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
