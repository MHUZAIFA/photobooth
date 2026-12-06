"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { enableNotifications } from "@/lib/client/push";
import { canAskToNotify, clearNotes, markAllRead, useNotes, type NoteKind } from "@/lib/client/notifications";
import { Icon, type IconName } from "./Icon";

const ICON: Record<NoteKind, IconName> = { "partner-done": "users", "strip-ready": "check", joined: "users" };

function when(at: number) {
  const mins = Math.round((Date.now() - at) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString();
}

export function NotificationList() {
  const notes = useNotes();
  const [canAsk, setCanAsk] = useState(false);

  useEffect(() => {
    // Permission state only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanAsk(canAskToNotify());
  }, []);

  useEffect(() => {
    const t = setTimeout(markAllRead, 1500);
    return () => clearTimeout(t);
  }, [notes.length]);

  return (
    <div className="notes">
      {canAsk && (
        <button type="button" className="btn btn-small" onClick={() => void enableNotifications().then(() => setCanAsk(canAskToNotify()))}>
          <Icon name="bell" size={18} />
          Also tell me when this tab is closed
        </button>
      )}
      {notes.length === 0 ? (
        <div className="notes-empty">
          <span className="finish-icon">
            <Icon name="bell" size={22} />
          </span>
          <p className="status">Nothing yet. When someone fills their half of a shared strip, you&apos;ll hear about it here.</p>
        </div>
      ) : (
        <>
          <ul className="notes-list">
            {notes.map((n) => (
              <li key={n.id} className={n.read ? undefined : "is-new"}>
                <Link href={n.href} className="note-row">
                  <span className="finish-icon">
                    <Icon name={ICON[n.kind]} size={20} filled={!n.read} />
                  </span>
                  <span className="note-text">
                    <strong>{n.title}</strong>
                    <span className="status">{n.body}</span>
                  </span>
                  <span className="note-when status">{when(n.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-link" onClick={clearNotes}>
            Clear all
          </button>
        </>
      )}
    </div>
  );
}
