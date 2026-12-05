"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { SessionView, StripSettings } from "@/lib/api-types";
import { getFrame } from "@/lib/frames";
import { DEFAULT_CROP, type Crop } from "@/lib/geometry";
import { PhotoError, prepareImageFile, type PreparedPhoto } from "@/lib/image";
import { canEditSlot, getLayout, slotsForRole, type Role } from "@/lib/layouts";
import { mergeLabels, normalizeSettings } from "@/lib/settings";
import { getTextFont, type PhotoLabel, type TextSettings } from "@/lib/text";
import { TextPanel } from "./TextPanel";
import { ProDialog } from "../ProDialog";
import { usePro, useToast } from "../Providers";
import { ApiError, saveBooth, sessionApi } from "./api";
import { CameraDialog } from "./CameraDialog";
import { renderStripCanvas } from "./exportStrip";
import { FinishPanel } from "./FinishPanel";
import { FramePanel } from "./FramePanel";
import { LayoutPicker } from "./LayoutPicker";
import { PhotoPanel } from "./PhotoPanel";
import { SharePanel } from "./SharePanel";
import { boothReducer, initialBoothState, usesPro, type BoothState } from "./state";
import { StripPreview } from "./StripPreview";

export interface RemoteBooth {
  id: string;
  token: string;
  role: Role;
  guestToken?: string;
  initial: SessionView;
  onClosed: () => void;
}

type Tab = "layout" | "frame" | "photos" | "text" | "finish";
const TABS: { id: Tab; label: string }[] = [
  { id: "layout", label: "Layout" },
  { id: "frame", label: "Frame" },
  { id: "photos", label: "Photos" },
  { id: "text", label: "Text" },
  { id: "finish", label: "Finish" },
];

const POLL_MS = 4000;

async function dimensionsOf(blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const dims = { width: bmp.width, height: bmp.height };
  bmp.close();
  return dims;
}

function initialFor(remote?: RemoteBooth): BoothState {
  if (!remote) return initialBoothState();
  const base = initialBoothState(remote.initial.layoutId);
  return { ...base, settings: normalizeSettings(remote.initial.settings, getLayout(remote.initial.layoutId)), active: slotsForRole(getLayout(remote.initial.layoutId), remote.role)[0] ?? 0 };
}

export function BoothApp({ remote }: { remote?: RemoteBooth }) {
  const router = useRouter();
  const toast = useToast();
  const { pro: ownPro } = usePro();
  const [state, dispatch] = useReducer(boothReducer, remote, initialFor);
  const [tab, setTab] = useState<Tab>(remote ? "photos" : "layout");
  const [mode, setMode] = useState<"together" | "apart">("together");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [proReason, setProReason] = useState<string | null>(null);
  const [view, setView] = useState<SessionView | null>(remote?.initial ?? null);
  const [starting, setStarting] = useState(false);
  /** Photos still being resized on this device; sharing waits for them so none are left behind. */
  const [processing, setProcessing] = useState(0);
  const [proPreview, setProPreview] = useState<string | null>(null);
  // In a shared booth, Pro from either person unlocks Pro for both.
  const pro = ownPro || Boolean(view?.boothPro);
  const proFromFriend = !ownPro && Boolean(view?.boothPro);

  const layout = getLayout(state.layoutId);
  // In local Apart mode we preview the split as the creator ("a").
  const role: Role | null = remote ? remote.role : mode === "apart" ? "a" : null;
  const locked = usesPro(state) && !pro;

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /* ---------- Show people their own strip, Pro-style, when they hit a Pro feature ---------- */
  useEffect(() => {
    if (proReason === null) return;
    let cancelled = false;
    renderStripCanvas(stateRef.current, { ppi: 70, watermark: false })
      .then((c) => !cancelled && setProPreview(c.toDataURL("image/jpeg", 0.8)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [proReason]);

  /* ---------- Free object URLs that are no longer shown ---------- */
  const liveUrls = useRef(new Set<string>());
  useEffect(() => {
    const now = new Set(state.slots.filter(Boolean).map((s) => s!.url));
    for (const url of liveUrls.current) if (!now.has(url)) URL.revokeObjectURL(url);
    liveUrls.current = now;
  }, [state.slots]);
  useEffect(() => () => liveUrls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  /* ---------- Warn before leaving with unsaved local photos ---------- */
  useEffect(() => {
    if (remote) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (stateRef.current.slots.some(Boolean)) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [remote]);

  /* ---------- Shared booth: pull the other person's photos ---------- */
  const inflight = useRef(new Set<string>());
  const syncFromView = useCallback(
    async (v: SessionView, initial: boolean) => {
      if (!remote) return;
      // Settings: the creator owns them; labels are owned per square, so merge those.
      const layoutNow = getLayout(v.layoutId);
      const local = stateRef.current.settings;
      const labels = initial ? v.settings.labels : mergeLabels(layoutNow, v.settings.labels, local.labels, remote.role);
      if (initial || remote.role === "b") dispatch({ type: "settings", patch: { ...v.settings, labels } });
      else dispatch({ type: "settings", patch: { labels } });
      await Promise.all(
        v.slots.map(async (info) => {
          // Our own squares are edited here; the server only seeds them on first load.
          if (!initial && info.owner === remote.role) return;
          const local = stateRef.current.slots[info.index];
          if (info.version === null) {
            if (local && !local.uploading) dispatch({ type: "photo", index: info.index, photo: null });
            return;
          }
          if (local?.version === info.version) {
            const c = local.crop;
            if (c.x !== info.crop.x || c.y !== info.crop.y || c.zoom !== info.crop.zoom) dispatch({ type: "crop", index: info.index, crop: info.crop });
            return;
          }
          const key = `${info.index}:${info.version}`;
          if (inflight.current.has(key)) return;
          inflight.current.add(key);
          try {
            const blob = await sessionApi.photo(remote.id, remote.token, info.index);
            const dims = await dimensionsOf(blob);
            dispatch({
              type: "photo",
              index: info.index,
              photo: { url: URL.createObjectURL(blob), ...dims, crop: info.crop, version: info.version, blob },
            });
          } catch {
            // Try again on the next poll.
          } finally {
            inflight.current.delete(key);
          }
        }),
      );
    },
    [remote],
  );

  useEffect(() => {
    if (!remote) return;
    void syncFromView(remote.initial, true);
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const v = await sessionApi.get(remote.id, remote.token);
        setView(v);
        await syncFromView(v, false);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          clearInterval(timer);
          remote.onClosed();
        }
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [remote, syncFromView]);

  const refreshView = useCallback(async () => {
    if (!remote) return;
    try {
      setView(await sessionApi.get(remote.id, remote.token));
    } catch {
      // next poll will catch up
    }
  }, [remote]);

  /* ---------- Editing ---------- */

  const placePhoto = useCallback(
    async (index: number, prepared: PreparedPhoto) => {
      const url = URL.createObjectURL(prepared.blob);
      dispatch({
        type: "photo",
        index,
        photo: { url, width: prepared.width, height: prepared.height, crop: DEFAULT_CROP, version: null, blob: prepared.blob, uploading: Boolean(remote) },
      });
      if (!remote) return;
      try {
        const res = await sessionApi.upload(remote.id, remote.token, index, prepared.blob);
        dispatch({ type: "uploading", index, uploading: false, version: res.version });
      } catch (e) {
        dispatch({ type: "photo", index, photo: null });
        toast(e instanceof Error ? e.message : "Upload failed.", "error");
      }
    },
    [remote, toast],
  );

  const handleFiles = useCallback(
    async (startIndex: number, files: File[]) => {
      const s = stateRef.current;
      const editable = s.slots.map((_, i) => canEditSlot(layout, i, role));
      // First file goes where they asked; the rest fill the next empty squares.
      const order = [startIndex, ...s.slots.map((_, i) => (startIndex + 1 + i) % s.slots.length).filter((i) => i !== startIndex && !s.slots[i])];
      const targets = order.filter((i) => editable[i]).slice(0, files.length);
      setProcessing((n) => n + targets.length);
      for (let k = 0; k < targets.length; k++) {
        try {
          await placePhoto(targets[k], await prepareImageFile(files[k]));
        } catch (e) {
          toast(e instanceof PhotoError ? e.message : "That photo couldn't be used.", "error");
        } finally {
          setProcessing((n) => n - 1);
        }
      }
      if (files.length > targets.length) toast("There weren't enough empty squares for every photo.");
    },
    [layout, role, placePhoto, toast],
  );

  const cropTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const changeCrop = useCallback(
    (index: number, crop: Partial<Crop>) => {
      dispatch({ type: "crop", index, crop });
      if (!remote) return;
      clearTimeout(cropTimers.current.get(index));
      cropTimers.current.set(
        index,
        setTimeout(() => {
          const c = stateRef.current.slots[index]?.crop;
          if (c) sessionApi.setCrop(remote.id, remote.token, index, c).catch(() => undefined);
        }, 600),
      );
    },
    [remote],
  );

  const clearPhoto = useCallback(
    (index: number) => {
      dispatch({ type: "photo", index, photo: null });
      if (remote) sessionApi.clear(remote.id, remote.token, index).catch((e) => toast(e.message, "error"));
    },
    [remote, toast],
  );

  /**
   * Sends settings to a shared booth, debounced. The creator sends everything;
   * the guest only sends labels (the server keeps only those for their own squares).
   */
  const settingsTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pushSettings = useCallback(() => {
    if (!remote) return;
    clearTimeout(settingsTimer.current);
    settingsTimer.current = setTimeout(() => {
      const s = stateRef.current.settings;
      const body = remote.role === "a" ? s : { labels: s.labels };
      sessionApi.updateSettings(remote.id, remote.token, body).catch((e) => toast(e.message, "error"));
    }, 500);
  }, [remote, toast]);

  /** Shared booths enforce Pro on the server, so stop Pro choices early with a friendly prompt. */
  const blockedInSharedBooth = useCallback(
    (needsPro: boolean, what: string) => {
      if (remote && needsPro && !pro) {
        setProReason(`${what} ${what.endsWith("s") ? "are" : "is"} part of Pro. In a shared booth they unlock once you have Pro.`);
        return true;
      }
      return false;
    },
    [remote, pro],
  );

  const changeSettings = useCallback(
    (patch: Partial<StripSettings>) => {
      if (blockedInSharedBooth(Boolean(patch.frameId && getFrame(patch.frameId).pro), "That frame")) return;
      dispatch({ type: "settings", patch });
      if (remote?.role === "a") pushSettings();
    },
    [remote, blockedInSharedBooth, pushSettings],
  );

  const changeText = useCallback(
    (patch: Partial<TextSettings>) => {
      const proFont = Boolean(patch.font && getTextFont(patch.font).pro);
      const proColor = Boolean(patch.color && patch.color !== "auto");
      if (blockedInSharedBooth(proFont || proColor, proFont ? "Extra fonts" : "Text colours")) return;
      dispatch({ type: "text", patch });
      if (remote?.role === "a") pushSettings();
    },
    [remote, blockedInSharedBooth, pushSettings],
  );

  const changeLabel = useCallback(
    (index: number, label: PhotoLabel | null) => {
      if (blockedInSharedBooth(Boolean(label), "Words on photos")) return;
      dispatch({ type: "label", index, label });
      pushSettings();
    },
    [blockedInSharedBooth, pushSettings],
  );

  /* ---------- Local → shared ---------- */

  async function startShared() {
    if (locked) {
      setProReason("This setup uses Pro items. Unlock Pro, or pick a free layout and frame to share.");
      return;
    }
    setStarting(true);
    try {
      const s = stateRef.current;
      const created = await sessionApi.create(s.layoutId, s.settings);
      saveBooth(created.id, { token: created.creatorToken, role: "a", guestToken: created.guestToken });
      // Send over anything already taken in the creator's half.
      for (const i of slotsForRole(layout, "a")) {
        const p = s.slots[i];
        if (p) {
          await sessionApi.upload(created.id, created.creatorToken, i, p.blob);
          if (p.crop.zoom !== 1 || p.crop.x !== 0.5 || p.crop.y !== 0.5) await sessionApi.setCrop(created.id, created.creatorToken, i, p.crop);
        }
      }
      router.push(`/s/${created.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't start the shared booth.", "error");
      setStarting(false);
    }
  }

  /* ---------- Derived ---------- */

  const emptyEditable = useMemo(() => {
    const order = state.slots.map((_, k) => (state.active + k) % state.slots.length);
    return order.filter((i) => !state.slots[i] && canEditSlot(layout, i, role));
  }, [state.slots, state.active, layout, role]);
  const cameraTargets = emptyEditable.length ? emptyEditable : canEditSlot(layout, state.active, role) ? [state.active] : [];

  function selectSlot(i: number) {
    dispatch({ type: "active", index: i });
    setTab("photos");
  }

  function onTabKey(e: React.KeyboardEvent, idx: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = TABS[(idx + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
    setTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }

  const otherRole: Role = role === "a" ? "b" : "a";

  return (
    <div className="page">
      {!remote && (
        <div style={{ display: "grid", gap: "0.6rem", justifyItems: "start", paddingTop: "1.25rem" }}>
          <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", margin: 0 }}>The booth</h1>
          <div className="mode-switch" role="group" aria-label="Who's in the booth">
            <button type="button" aria-pressed={mode === "together"} onClick={() => setMode("together")}>
              Together here
            </button>
            <button type="button" aria-pressed={mode === "apart"} onClick={() => setMode("apart")}>
              Apart, side by side
            </button>
          </div>
        </div>
      )}

      {remote && view && (
        <SharePanel
          id={remote.id}
          role={remote.role}
          token={remote.token}
          guestToken={remote.guestToken}
          layout={layout}
          expiresAt={view.expiresAt}
          filled={state.slots.filter(Boolean).length}
          total={state.slots.length}
          onClosed={remote.onClosed}
          onRemoveMine={() => slotsForRole(layout, remote.role).forEach((i) => state.slots[i] && clearPhoto(i))}
        />
      )}

      {proFromFriend && (
        <p className="note" style={{ marginTop: "1rem" }}>
          Your booth partner has Pro, so every Pro layout, frame and font is unlocked for you in this booth. Want it for all
          your strips? <a href="/pro">Get Pro</a>.
        </p>
      )}

      <div className="booth">
        <div className="booth-stage">
          <StripPreview
            state={state}
            role={role}
            onSelect={selectSlot}
            onPan={(i, c) => changeCrop(i, c)}
            onDropFile={(i, f) => void handleFiles(i, [f])}
            watermark={!pro}
          />
          <p className="status" style={{ margin: 0, textAlign: "center" }}>
            Tap a square to take a photo or add one you already have{role ? ` · you fill the ${layout.splitLabel[role]}` : ""}.
          </p>
        </div>

        <div className="panel">
          <div className="tabs" role="tablist" aria-label="Booth steps">
            {TABS.map((t, idx) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                className="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, idx)}
              >
                <span className="num">0{idx + 1}</span>
                {t.label}
              </button>
            ))}
          </div>

          <div className="tab-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === "layout" && (
              <>
                <h2>Choose a layout</h2>
                {remote ? (
                  <p className="note">The layout is fixed once a booth is shared, so both halves line up.</p>
                ) : (
                  <LayoutPicker value={state.layoutId} isPro={pro} onChange={(id) => dispatch({ type: "layout", layoutId: id })} />
                )}
                {!remote && <p className="status" style={{ marginTop: "1rem" }}>{layout.blurb}</p>}
                {mode === "apart" && !remote && (
                  <ApartIntro layoutSplit={layout.splitLabel} onStart={startShared} starting={starting} busy={processing > 0} locked={locked} />
                )}
              </>
            )}
            {tab === "frame" && (
              <>
                <h2>Pick a frame</h2>
                <FramePanel settings={state.settings} onChange={changeSettings} isPro={pro} readOnly={remote?.role === "b"} />
              </>
            )}
            {tab === "photos" && (
              <>
                <h2>Fill the squares</h2>
                {mode === "apart" && !remote && (
                  <ApartIntro layoutSplit={layout.splitLabel} onStart={startShared} starting={starting} busy={processing > 0} locked={locked} compact />
                )}
                <PhotoPanel
                  state={state}
                  role={role}
                  onSelect={(i) => dispatch({ type: "active", index: i })}
                  onFiles={(i, f) => void handleFiles(i, f)}
                  onCrop={changeCrop}
                  onClear={clearPhoto}
                  onOpenCamera={() => setCameraOpen(true)}
                  emptyEditable={emptyEditable}
                />
                {role && (
                  <p className="status" style={{ marginTop: "1rem" }}>
                    Need inspiration for your half? <Link href="/poses#apart">Poses for miles apart</Link>. The other person fills the {layout.splitLabel[otherRole]}.
                  </p>
                )}
              </>
            )}
            {tab === "text" && (
              <>
                <h2>Add your words</h2>
                <TextPanel
                  state={state}
                  role={role}
                  isPro={pro}
                  stripReadOnly={remote?.role === "b"}
                  onSettings={changeSettings}
                  onText={changeText}
                  onLabel={changeLabel}
                  onSelect={(i) => dispatch({ type: "active", index: i })}
                />
              </>
            )}
            {tab === "finish" && (
              <>
                <h2>Finish &amp; keep</h2>
                <FinishPanel
                  state={state}
                  locked={locked}
                  pro={pro}
                  onNeedPro={() => setProReason("This strip uses a Pro layout or frame.")}
                  remote={remote && view ? { id: remote.id, token: remote.token, role: remote.role, gallery: view.gallery, refresh: refreshView } : null}
                />
              </>
            )}
          </div>
        </div>
      </div>

      <CameraDialog
        open={cameraOpen}
        targets={cameraTargets}
        onCapture={(i, p) => placePhoto(i, p)}
        onClose={() => setCameraOpen(false)}
      />
      <ProDialog
        open={proReason !== null}
        reason={proReason ?? undefined}
        preview={proPreview}
        onClose={() => {
          setProReason(null);
          setProPreview(null);
        }}
      />
    </div>
  );
}

function ApartIntro({
  layoutSplit,
  onStart,
  starting,
  busy,
  locked,
  compact,
}: {
  layoutSplit: { a: string; b: string };
  onStart: () => void;
  starting: boolean;
  busy: boolean;
  locked: boolean;
  compact?: boolean;
}) {
  return (
    <div className="note" style={{ display: "grid", gap: "0.6rem", margin: compact ? "0 0 1.25rem" : "1.25rem 0 0" }}>
      <p>
        <strong>Apart mode:</strong> you fill the {layoutSplit.a}, your person fills the {layoutSplit.b} from their own
        phone. When you&apos;re ready, we&apos;ll make a private link to send them.
      </p>
      <p className="muted" style={{ fontSize: "0.88rem" }}>
        Shared photos are stored privately for up to 24 hours so you can both see them, then deleted. You can delete
        them sooner at any time. Nobody at Side by Side looks at them.
      </p>
      <div>
        <button type="button" className="btn btn-primary btn-small" onClick={onStart} disabled={starting || busy}>
          {starting ? "Setting up…" : busy ? "Adding your photos…" : locked ? "Unlock Pro to share this setup" : "Create the shared booth"}
        </button>
      </div>
    </div>
  );
}
