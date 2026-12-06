"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { FILTERS, filterCss, type FilterId } from "@/lib/filters";
import { captureVideoFrame, type PreparedPhoto } from "@/lib/image";
import { getPoseGuide } from "@/lib/poseGuides";
import { isFreeGuide, POSE_GROUPS, POSE_SEQUENCES, POSES, randomPoses, type Pose } from "@/lib/poses";
import { ApiError, poseGuideApi } from "./api";
import { PoseGuideOverlay } from "./PoseGuideOverlay";

interface Props {
  open: boolean;
  targets: number[];
  onCapture: (index: number, photo: PreparedPhoto) => void | Promise<void>;
  onClose: () => void;
  filter: FilterId;
  onFilter?: (id: FilterId) => void;
  isPro: boolean;
  onNeedPro: (reason: string) => void;
  start?: CameraStart | null;
}

export interface CameraStart {
  poseId: string | null;
  storyId: string | null;
}

type Facing = "user" | "environment";
type ShootMode = "one" | "all";

const TIMERS = [0, 3, 5, 10];
const RING_TONES = [
  { id: "cool", name: "Cool", rgb: "226 236 255" },
  { id: "day", name: "Daylight", rgb: "255 255 255" },
  { id: "warm", name: "Warm", rgb: "255 228 190" },
] as const;
type RingTone = (typeof RING_TONES)[number]["id"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Camera access was blocked. Allow the camera in your browser's site settings, or upload photos instead.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "We couldn't find a camera on this device. You can upload photos instead.";
  if (name === "NotReadableError") return "Your camera is busy in another app. Close it there and try again.";
  return "The camera couldn't start. You can upload photos instead.";
}

export function CameraDialog({ open, targets, onCapture, onClose, filter, onFilter, isPro, onNeedPro, start }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef(false);

  const [facing, setFacing] = useState<Facing>("user");
  const [mirror, setMirror] = useState(true);
  const [timer, setTimer] = useState(3);
  const [gap, setGap] = useState(2);
  const [mode, setMode] = useState<ShootMode>("all");
  const [flash, setFlash] = useState(false);
  const [torch, setTorch] = useState(false);
  const [grid, setGrid] = useState(false);
  const [ring, setRing] = useState(false);
  const [ringTone, setRingTone] = useState<RingTone>("day");
  const [ringLevel, setRingLevel] = useState(100);
  const [prompts, setPrompts] = useState<"off" | "random" | string>("random");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [shutterKey, setShutterKey] = useState(0);
  const [screenFlash, setScreenFlash] = useState(false);
  const [shooting, setShooting] = useState(false);
  const [shot, setShot] = useState(0);
  const [total, setTotal] = useState(0);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [more, setMore] = useState(false);
  const [guidePose, setGuidePose] = useState<Pose | null>(null);
  const [picker, setPicker] = useState(false);
  const [triesLeft, setTriesLeft] = useState<number | null>(null);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const unlockedRef = useRef(new Set<string>());

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setError(null);
      setReady(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(window.isSecureContext ? "This browser can't use the camera. You can upload photos instead." : "The camera only works over a secure (https) connection.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const caps = stream.getVideoTracks()[0]?.getCapabilities?.() as { torch?: boolean } | undefined;
        setTorch(Boolean(caps?.torch));
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          await v.play().catch(() => undefined);
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) setError(cameraErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, facing]);

  useEffect(() => {
    if (!open) stop();
    return stop;
  }, [open, stop]);

  async function openPicker() {
    setPicker((p) => !p);
    setGuideError(null);
    if (isPro) return;
    try {
      const status = await poseGuideApi.status();
      setTriesLeft(status.pro ? null : status.remaining);
    } catch {
      setTriesLeft(null);
    }
  }

  async function chooseGuide(pose: Pose): Promise<boolean> {
    setGuideError(null);
    if (isPro || isFreeGuide(pose.id) || unlockedRef.current.has(pose.id)) {
      setGuidePose(pose);
      setPicker(false);
      return true;
    }
    setUnlocking(true);
    try {
      const status = await poseGuideApi.unlock(pose.id);
      unlockedRef.current.add(pose.id);
      setTriesLeft(status.remaining);
      setGuidePose(pose);
      setPicker(false);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) setTriesLeft(0);
      setGuideError(err instanceof Error ? err.message : "That didn't work. Try again.");
      return false;
    } finally {
      setUnlocking(false);
    }
  }

  const applyStart = useEffectEvent((s: CameraStart) => {
    if (s.storyId && POSE_SEQUENCES.some((seq) => seq.id === s.storyId)) setPrompts(s.storyId);
    const pose = POSES.find((p) => p.id === s.poseId);
    if (pose) void chooseGuide(pose).then((ok) => !ok && setPicker(true));
  });
  useEffect(() => {
    // Runs once per "Try it" link, which arrives from the URL after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open && start) applyStart(start);
  }, [open, start]);

  function poseList(n: number): string[] {
    if (guidePose) return Array.from({ length: n }, () => guidePose.title);
    if (prompts === "off") return [];
    if (prompts === "random") return randomPoses(n).map((p) => p.title);
    const seq = POSE_SEQUENCES.find((s) => s.id === prompts);
    return seq ? Array.from({ length: n }, (_, i) => seq.frames[i % 4]) : [];
  }

  async function setTorchOn(on: boolean) {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
    } catch {
      setTorch(false);
    }
  }

  async function takeOne(video: HTMLVideoElement): Promise<PreparedPhoto> {
    const mirrored = facing === "user" && mirror;
    if (flash && torch) {
      await setTorchOn(true);
      await wait(350);
      const photo = await captureVideoFrame(video, mirrored);
      void setTorchOn(false);
      return photo;
    }
    if (flash) {
      setScreenFlash(true);
      await wait(220);
      const photo = await captureVideoFrame(video, mirrored);
      setScreenFlash(false);
      return photo;
    }
    setShutterKey((k) => k + 1);
    return captureVideoFrame(video, mirrored);
  }

  async function shoot() {
    const video = videoRef.current;
    if (!video || !ready || shooting) return;
    const queue = mode === "all" ? targets : targets.slice(0, 1);
    if (queue.length === 0) return;
    abortRef.current = false;
    setShooting(true);
    setTotal(queue.length);
    const poses = poseList(queue.length);
    try {
      for (let s = 0; s < queue.length; s++) {
        setShot(s + 1);
        setPrompt(poses[s] ?? null);
        setAnnounce(`Photo ${s + 1} of ${queue.length}${poses[s] ? `. Pose: ${poses[s]}` : ""}`);
        const seconds = s === 0 ? timer : gap;
        for (let c = seconds; c > 0; c--) {
          if (abortRef.current) return;
          setCount(c);
          await wait(1000);
        }
        if (abortRef.current) return;
        setCount(null);
        await onCapture(queue[s], await takeOne(video));
      }
      setAnnounce("All done!");
      await wait(500);
      onClose();
    } catch {
      setError("That shot didn't work. Try again.");
    } finally {
      setCount(null);
      setPrompt(null);
      setShooting(false);
      setShot(0);
      setScreenFlash(false);
    }
  }

  function cancel() {
    abortRef.current = true;
    setReady(false);
    onClose();
  }

  const left = targets.length;

  return (
    <dialog
      ref={dialogRef}
      className="capture"
      aria-labelledby="capture-title"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <div className={`capture-shell${screenFlash ? " lit" : ""}`}>
        <header className="capture-top">
          <button type="button" className="icon-btn" onClick={cancel} aria-label="Close camera">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <h2 id="capture-title" className="capture-title">
            {shooting ? `Photo ${shot} of ${total}` : left ? `${left} square${left > 1 ? "s" : ""} to fill` : "Retake this square"}
          </h2>
          <div className="capture-tools">
            <button
              type="button"
              className={`icon-btn guide-btn${guidePose || picker ? " on" : ""}`}
              aria-pressed={picker}
              aria-controls="guide-picker"
              onClick={openPicker}
              disabled={shooting}
              title="Pose guide"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="7.5" r="3.5" strokeDasharray="2.5 2" />
                <path d="M5 21c0-4.4 3.1-7.5 7-7.5s7 3.1 7 7.5" strokeDasharray="2.5 2" />
              </svg>
              <span className="visually-hidden">Pose guide</span>
            </button>
            <button
              type="button"
              className={`icon-btn${flash ? " on" : ""}`}
              aria-pressed={flash}
              onClick={() => setFlash((f) => !f)}
              disabled={shooting}
              title={torch ? "Flash: uses your camera light" : "Flash: lights you up with the screen"}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill={flash ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
              </svg>
              <span className="visually-hidden">Flash</span>
            </button>
            <button
              type="button"
              className={`icon-btn${ring ? " on" : ""}`}
              aria-pressed={ring}
              onClick={() => {
                setRing((r) => !r);
                if (!ring) setMore(true);
              }}
              title="Ring light: a soft glow around the preview. Turn your screen brightness up for the best light."
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" strokeWidth="3" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span className="visually-hidden">Ring light</span>
            </button>
            <button type="button" className={`icon-btn${grid ? " on" : ""}`} aria-pressed={grid} onClick={() => setGrid((g) => !g)} title="Grid lines">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
              </svg>
              <span className="visually-hidden">Grid</span>
            </button>
            <button type="button" className="icon-btn" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} disabled={shooting} title="Switch camera">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 7h-3l-2-2H9L7 7H4v12h16z" />
                <path d="M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2" />
              </svg>
              <span className="visually-hidden">Switch camera</span>
            </button>
          </div>
        </header>

        <div
          className={`capture-stage${ring ? " ring" : ""}`}
          style={ring ? ({ "--ring": `rgb(${RING_TONES.find((t) => t.id === ringTone)!.rgb} / ${ringLevel / 100})` } as React.CSSProperties) : undefined}
        >
          {error ? (
            <p className="capture-error" role="alert">
              {error}
            </p>
          ) : (
            <div className="capture-view">
              <video
                ref={videoRef}
                playsInline
                muted
                className={facing === "user" && mirror ? "mirror" : ""}
                style={{ filter: filterCss(filter) }}
                aria-label="Camera preview"
              />
              {grid && <div className="capture-grid" aria-hidden="true" />}
              {guidePose && getPoseGuide(guidePose.id) && <PoseGuideOverlay guide={getPoseGuide(guidePose.id)!} />}
              {guidePose && !shooting && (
                <div className="guide-chip">
                  <span>
                    <strong>{guidePose.title}</strong> {guidePose.how}
                  </span>
                  <button type="button" className="btn-link" onClick={() => setGuidePose(null)}>
                    Hide guide
                  </button>
                </div>
              )}
              {count !== null && (
                <div key={`count-${count}`} className="countdown" aria-hidden="true">
                  {count}
                </div>
              )}
              <div key={`flash-${shutterKey}`} className={`flash${shutterKey ? " on" : ""}`} aria-hidden="true" />
              {prompt && <div className="pose-prompt">{prompt}</div>}
              {!ready && !error && <div className="capture-loading">Starting camera…</div>}
              {picker && (
                <div id="guide-picker" className="guide-picker" role="dialog" aria-label="Choose a pose guide">
                  <div className="guide-picker-head">
                    <div>
                      <h3>Pose guide</h3>
                      <p>
                        Pick a pose and line yourself up with the outline.
                        {!isPro && (
                          <>
                            {" "}
                            Booth classics are free; the rest are Pro.
                            {triesLeft !== null && (
                              <>
                                {" "}
                                <strong>
                                  {triesLeft > 0 ? `${triesLeft} free Pro tr${triesLeft === 1 ? "y" : "ies"} left.` : "Free Pro tries used."}
                                </strong>
                              </>
                            )}
                          </>
                        )}
                      </p>
                    </div>
                    <button type="button" className="icon-btn" onClick={() => setPicker(false)} aria-label="Close pose guide">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </div>
                  {guideError && (
                    <div className="guide-upsell" role="alert">
                      <p>{guideError}</p>
                      {triesLeft === 0 && (
                        <button
                          type="button"
                          className="btn btn-small btn-primary"
                          onClick={() => {
                            cancel();
                            onNeedPro("Pose guides are part of Pro.");
                          }}
                        >
                          Get Pro
                        </button>
                      )}
                    </div>
                  )}
                  <div className="guide-groups">
                    {POSE_GROUPS.map((g) => (
                      <section key={g.id}>
                        <h4>{g.name}</h4>
                        <div className="guide-list">
                          {POSES.filter((p) => p.group === g.id && getPoseGuide(p.id)).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className={`guide-option${guidePose?.id === p.id ? " on" : ""}`}
                              onClick={() => chooseGuide(p)}
                              disabled={unlocking}
                            >
                              <PoseThumb poseId={p.id} />
                              <span>{p.title}</span>
                              {!isPro && !isFreeGuide(p.id) && <span className="guide-pro">Pro</span>}
                            </button>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <p className="visually-hidden" aria-live="assertive">
            {announce}
          </p>
        </div>

        <div className="capture-filters" role="radiogroup" aria-label="Photo look">
          {FILTERS.map((f) => (
            <label key={f.id} className={`filter-pill${filter === f.id ? " on" : ""}`}>
              <input type="radio" name="capture-filter" checked={filter === f.id} onChange={() => onFilter?.(f.id)} disabled={!onFilter || shooting} />
              <span className="filter-dot" style={{ filter: f.css }} aria-hidden="true" />
              {f.name}
              {f.pro && !isPro && <span className="pill-pro">Pro</span>}
            </label>
          ))}
        </div>

        <footer className="capture-controls">
          <div className="seg" role="radiogroup" aria-label="Countdown">
            {TIMERS.map((s) => (
              <label key={s} className={timer === s ? "on" : undefined}>
                <input type="radio" name="timer" checked={timer === s} onChange={() => setTimer(s)} disabled={shooting} />
                {s ? `${s}s` : "Off"}
              </label>
            ))}
          </div>

          <button
            type="button"
            className="shutter"
            onClick={shoot}
            disabled={!ready || shooting || targets.length === 0}
            aria-label={mode === "all" ? `Take ${targets.length} photos in a row` : "Take one photo"}
          >
            {shooting && <span className="shutter-ring" />}
          </button>

          <div className="seg" role="radiogroup" aria-label="How many photos">
            <label className={mode === "one" ? "on" : undefined}>
              <input type="radio" name="shoot-mode" checked={mode === "one"} onChange={() => setMode("one")} disabled={shooting} />
              One
            </label>
            <label className={mode === "all" ? "on" : undefined}>
              <input type="radio" name="shoot-mode" checked={mode === "all"} onChange={() => setMode("all")} disabled={shooting || targets.length < 2} />
              All{targets.length > 1 ? ` ${targets.length}` : ""}
            </label>
          </div>
        </footer>

        <div className="capture-more">
          <button type="button" className="btn-link" aria-expanded={more} onClick={() => setMore((m) => !m)}>
            {more ? "Fewer options" : "More options"}
          </button>
          {more && (
            <div className="capture-options">
              {ring && (
                <div className="ring-options">
                  <span className="ring-options-label">Ring light</span>
                  <div className="seg" role="radiogroup" aria-label="Ring light tone">
                    {RING_TONES.map((t) => (
                      <label key={t.id} className={ringTone === t.id ? "on" : undefined}>
                        <input type="radio" name="ring-tone" checked={ringTone === t.id} onChange={() => setRingTone(t.id)} />
                        {t.name}
                      </label>
                    ))}
                  </div>
                  <label className="range-field">
                    <span>
                      Brightness <strong>{ringLevel}%</strong>
                    </span>
                    <input type="range" min={30} max={100} step={5} value={ringLevel} onChange={(e) => setRingLevel(Number(e.target.value))} />
                  </label>
                </div>
              )}
              <label className="range-field">
                <span>
                  Time between photos <strong>{gap}s</strong>
                </span>
                <input type="range" min={1} max={6} step={1} value={gap} onChange={(e) => setGap(Number(e.target.value))} disabled={shooting} />
              </label>
              <label className="select-field">
                <span>Pose ideas</span>
                <select value={prompts} onChange={(e) => setPrompts(e.target.value)} disabled={shooting}>
                  <option value="random">Surprise me</option>
                  {POSE_SEQUENCES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                  <option value="off">Off</option>
                </select>
              </label>
              {facing === "user" && (
                <label className="switch">
                  <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} disabled={shooting} />
                  <span>Mirror photos</span>
                </label>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

function PoseThumb({ poseId }: { poseId: string }) {
  const guide = getPoseGuide(poseId);
  if (!guide) return null;
  return (
    <span className="guide-thumb" aria-hidden="true">
      <PoseGuideOverlay guide={guide} thumb />
    </span>
  );
}
