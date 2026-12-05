"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { captureVideoFrame, type PreparedPhoto } from "@/lib/image";
import { POSE_SEQUENCES, randomPoses } from "@/lib/poses";

interface Props {
  open: boolean;
  /** Squares to fill, in shooting order. */
  targets: number[];
  onCapture: (index: number, photo: PreparedPhoto) => void | Promise<void>;
  onClose: () => void;
}

type Facing = "user" | "environment";

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Camera access was blocked. Allow the camera in your browser's site settings, or upload photos instead.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "We couldn't find a camera on this device. You can upload photos instead.";
  if (name === "NotReadableError") return "Your camera is busy in another app. Close it there and try again.";
  return "The camera couldn't start. You can upload photos instead.";
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function CameraDialog({ open, targets, onCapture, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef(false);

  const [facing, setFacing] = useState<Facing>("user");
  const [mirror, setMirror] = useState(true);
  const [delay, setDelay] = useState(3);
  const [prompts, setPrompts] = useState<"off" | "random" | string>("random");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(0);
  const [shooting, setShooting] = useState(false);
  const [shot, setShot] = useState(0);
  const [prompt, setPrompt] = useState<{ title: string; id?: string } | null>(null);
  const [announce, setAnnounce] = useState("");

  /** Turns the camera light off. Called whenever the dialog closes or unmounts. */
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

  function poseList(n: number): { title: string; id?: string }[] {
    if (prompts === "off") return [];
    if (prompts === "random") return randomPoses(n).map((p) => ({ title: p.title, id: p.id }));
    const seq = POSE_SEQUENCES.find((s) => s.id === prompts);
    return seq ? Array.from({ length: n }, (_, i) => ({ title: seq.frames[i % 4] })) : [];
  }

  async function shoot(all: boolean) {
    const video = videoRef.current;
    if (!video || !ready || shooting) return;
    const queue = all ? targets : targets.slice(0, 1);
    if (queue.length === 0) return;
    abortRef.current = false;
    setShooting(true);
    const poses = poseList(queue.length);
    try {
      for (let s = 0; s < queue.length; s++) {
        setShot(s + 1);
        setPrompt(poses[s] ?? null);
        setAnnounce(`Photo ${s + 1} of ${queue.length}${poses[s] ? `. Pose: ${poses[s].title}` : ""}`);
        for (let c = delay; c > 0; c--) {
          if (abortRef.current) return;
          setCount(c);
          await wait(1000);
        }
        if (abortRef.current) return;
        setCount(null);
        setFlash((f) => f + 1);
        const photo = await captureVideoFrame(video, facing === "user" && mirror);
        await onCapture(queue[s], photo);
        if (s < queue.length - 1) await wait(900); // a breath between shots, like a real booth
      }
      setAnnounce("All done!");
      onClose();
    } catch {
      setError("That shot didn't work. Try again.");
    } finally {
      setCount(null);
      setPrompt(null);
      setShooting(false);
      setShot(0);
    }
  }

  function cancel() {
    abortRef.current = true;
    setReady(false);
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="sheet camera"
      aria-labelledby="camera-title"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <div className="sheet-head">
        <h2 id="camera-title">Photo booth</h2>
        <button type="button" className="btn btn-small" onClick={cancel}>
          Close
        </button>
      </div>
      <div className="sheet-body" style={{ display: "grid", gap: "1rem" }}>
        {error ? (
          <p className="note" role="alert" style={{ color: "#2e2420" }}>
            {error}
          </p>
        ) : (
          <div className="camera-view">
            <video ref={videoRef} playsInline muted className={facing === "user" && mirror ? "mirror" : ""} aria-label="Camera preview" />
            {count !== null && (
              <div className="countdown" aria-hidden="true">
                {count}
              </div>
            )}
            <div key={flash} className={`flash${flash ? " on" : ""}`} aria-hidden="true" />
            {prompt && (
              <div className="pose-prompt">
                <span>{prompt.title}</span>
              </div>
            )}
            {shooting && (
              <div className="shot-counter">
                {shot} / {targets.length}
              </div>
            )}
          </div>
        )}
        <p className="visually-hidden" aria-live="assertive">
          {announce}
        </p>

        <div className="btn-row" style={{ justifyContent: "center" }}>
          <button
            type="button"
            className="shutter"
            onClick={() => shoot(false)}
            disabled={!ready || shooting || targets.length === 0}
            aria-label={`Take one photo with a ${delay} second countdown`}
          />
          {targets.length > 1 && (
            <button type="button" className="btn btn-primary" onClick={() => shoot(true)} disabled={!ready || shooting}>
              Shoot all {targets.length} in a row
            </button>
          )}
        </div>

        <div className="btn-row" style={{ fontSize: "0.92rem", justifyContent: "center" }}>
          <label>
            Countdown{" "}
            <select value={delay} onChange={(e) => setDelay(Number(e.target.value))} disabled={shooting}>
              <option value={3}>3 sec</option>
              <option value={5}>5 sec</option>
              <option value={10}>10 sec</option>
            </select>
          </label>
          <label>
            Pose prompts{" "}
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
            <label className="check" style={{ alignItems: "center" }}>
              <input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} disabled={shooting} />
              Mirror
            </label>
          )}
          <button type="button" className="btn btn-small" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} disabled={shooting}>
            Flip camera
          </button>
        </div>
      </div>
    </dialog>
  );
}
