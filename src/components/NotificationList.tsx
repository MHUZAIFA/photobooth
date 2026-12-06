"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { enableNotifications, pushSupported } from "@/lib/client/push";
import { clearNotes, markAllRead, removeNote, useNotes, type Note, type NoteKind } from "@/lib/client/notifications";
import { SignInToKeep, useAccount } from "./Account";
import { Icon, type IconName } from "./Icon";
import { useToast } from "./Providers";

const KIND: Record<NoteKind, { icon: IconName; action: string }> = {
  "partner-done": { icon: "users", action: "Add your photos" },
  "strip-ready": { icon: "download", action: "Download strip" },
  joined: { icon: "users", action: "Open booth" },
};

type Permission = "on" | "off" | "blocked" | "unsupported";

function devicePermission(): Permission {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted") return "on";
  if (Notification.permission === "denied") return "blocked";
  return "off";
}

const MINUTE = 60_000;

function subscribeMinutes(onChange: () => void) {
  const t = setInterval(onChange, MINUTE);
  return () => clearInterval(t);
}

const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/** The time to the minute, read only in the browser, so times are never baked into the prerender. */
function useNow() {
  return useSyncExternalStore(subscribeMinutes, currentMinute, () => 0);
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto", style: "short" });

function when(at: number, now: number) {
  const mins = Math.round((now - at) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return rtf.format(-mins, "minute");
  const hours = Math.round(mins / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function dayLabel(at: number, now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (at >= start.getTime()) return "Today";
  if (at >= start.getTime() - 86_400_000) return "Yesterday";
  return "Earlier";
}

function groupByDay(notes: Note[], now: number) {
  const groups: { label: string; notes: Note[] }[] = [];
  for (const n of notes) {
    const label = dayLabel(n.at, now);
    const last = groups.at(-1);
    if (last?.label === label) last.notes.push(n);
    else groups.push({ label, notes: [n] });
  }
  return groups;
}

function Channels() {
  const account = useAccount();
  const toast = useToast();
  const [device, setDevice] = useState<Permission | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Permission state only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDevice(devicePermission());
  }, []);

  async function turnOn() {
    setBusy(true);
    const ok = await enableNotifications();
    setBusy(false);
    setDevice(devicePermission());
    if (ok) toast("Notifications are on for this device.", "success");
  }

  const closedToo = pushSupported() && account.enabled && account.signedIn;

  return (
    <section className="note-channels" aria-labelledby="channels-title">
      <h2 id="channels-title">How we let you know</h2>
      <ul>
        <li>
          <span className="note-channel-icon">
            <Icon name="bell" size={20} />
          </span>
          <span className="note-channel-text">
            <strong>This device</strong>
            <span>
              {device === "on" && (closedToo ? "On, even when the site is closed." : "On while the site is open.")}
              {device === "off" && "Off. Get a ping when your person adds their photos."}
              {device === "blocked" && "Blocked. Allow notifications for this site in your browser settings."}
              {device === "unsupported" && "This browser can't show notifications."}
            </span>
          </span>
          {device === "on" && <span className="note-channel-state">On</span>}
          {device === "off" && (
            <button type="button" className="btn btn-small" onClick={turnOn} disabled={busy}>
              Turn on
            </button>
          )}
        </li>
        {account.enabled && account.loaded && (
          <li>
            <span className="note-channel-icon">
              <Icon name="mail" size={20} />
            </span>
            <span className="note-channel-text">
              <strong>Email</strong>
              <span>
                {account.signedIn ? "On. We email you when a shared strip is ready to download." : "Sign in to get an email when a shared strip is ready."}
              </span>
            </span>
            {account.signedIn ? <span className="note-channel-state">On</span> : <SignInToKeep>Sign in</SignInToKeep>}
          </li>
        )}
      </ul>
    </section>
  );
}

export function NotificationList() {
  const notes = useNotes();
  const now = useNow();
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const unread = notes.filter((n) => !n.read).map((n) => n.id);
    if (unread.length === 0) return;
    // Remember what was new on arrival, so it stays marked for this visit after it's marked read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFresh((s) => new Set([...s, ...unread]));
    const t = setTimeout(markAllRead, 1500);
    return () => clearTimeout(t);
  }, [notes]);

  return (
    <div className="notes">
      {notes.length === 0 ? (
        <div className="notes-empty">
          <span className="notes-empty-icon">
            <Icon name="bell" size={26} />
          </span>
          <h2>You&apos;re all caught up</h2>
          <p>When you make a strip apart, this is where you&apos;ll hear that:</p>
          <ul>
            <li>your person joined the booth</li>
            <li>they added their photos</li>
            <li>your strip is ready to download</li>
          </ul>
          <Link href="/booth" className="btn btn-primary btn-small">
            <Icon name="camera" size={18} />
            Start a booth
          </Link>
        </div>
      ) : (
        <section aria-labelledby="notes-title">
          <div className="notes-head">
            <h2 id="notes-title">Updates</h2>
            <button type="button" className="btn btn-small" onClick={clearNotes}>
              Clear all
            </button>
          </div>
          {groupByDay(notes, now).map((g) => (
            <div key={g.label} className="notes-group">
              <h3>{g.label}</h3>
              <ul className="notes-list">
                {g.notes.map((n) => (
                  <li key={n.id} className={fresh.has(n.id) ? "is-new" : undefined}>
                    <span className="note-icon">
                      <Icon name={KIND[n.kind].icon} size={20} filled={fresh.has(n.id)} />
                    </span>
                    <span className="note-text">
                      <strong>
                        {n.title}
                        {fresh.has(n.id) && <span className="visually-hidden"> (new)</span>}
                      </strong>
                      <span>{n.body}</span>
                      <span className="note-when">{when(n.at, now)}</span>
                    </span>
                    <span className="note-actions">
                      <Link href={n.href} className="btn btn-small">
                        {KIND[n.kind].action}
                      </Link>
                      <button type="button" className="icon-btn note-remove" aria-label={`Remove “${n.title}”`} onClick={() => removeNote(n.id)}>
                        <Icon name="close" size={16} />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      <Channels />
    </div>
  );
}
