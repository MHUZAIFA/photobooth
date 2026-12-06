import { useSyncExternalStore } from "react";
import { storage } from "./storage";

export type NoteKind = "partner-done" | "strip-ready" | "joined";

export interface Note {
  /** Stable per event, so the same news is never listed twice. */
  id: string;
  kind: NoteKind;
  title: string;
  body: string;
  href: string;
  at: number;
  read: boolean;
}

const KEY = "sbs-notes";
const KEEP = 50;
const EVENT = "sbs:notes";
const EMPTY: Note[] = [];

let cache: Note[] | null = null;

function load(): Note[] {
  if (cache) return cache;
  const raw = storage.readJson<unknown>(KEY, []);
  cache = Array.isArray(raw) ? (raw as Note[]) : [];
  return cache;
}

function save(notes: Note[]) {
  cache = notes.slice(0, KEEP);
  storage.writeJson(KEY, cache);
  window.dispatchEvent(new Event(EVENT));
}

/** Adds a note unless one with the same id exists. Returns whether it was new. */
export function addNote(note: Omit<Note, "at" | "read">): boolean {
  const notes = load();
  if (notes.some((n) => n.id === note.id)) return false;
  save([{ ...note, at: Date.now(), read: false }, ...notes]);
  return true;
}

export function markAllRead() {
  const notes = load();
  if (notes.every((n) => n.read)) return;
  save(notes.map((n) => ({ ...n, read: true })));
}

export function removeNote(id: string) {
  save(load().filter((n) => n.id !== id));
}

export function clearNotes() {
  save([]);
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useNotes(): Note[] {
  return useSyncExternalStore(subscribe, load, () => EMPTY);
}

export function useUnreadCount(): number {
  return useNotes().filter((n) => !n.read).length;
}

/** Shows a system notification too, when the person allowed it and isn't looking at the page. */
export function systemNotify(title: string, body: string, href: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return;
  const n = new Notification(title, { body, icon: "/icon.svg", tag: href });
  n.onclick = () => {
    window.focus();
    window.location.assign(href);
  };
}

export function canAskToNotify(): boolean {
  return typeof Notification !== "undefined" && Notification.permission === "default";
}
