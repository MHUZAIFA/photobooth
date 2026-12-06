"use client";

import { useRef, useState } from "react";
import { MAX_ZOOM } from "@/lib/geometry";
import { canEditSlot, getLayout, type Role } from "@/lib/layouts";
import type { BoothState } from "./state";

interface Props {
  state: BoothState;
  role: Role | null;
  onSelect: (index: number) => void;
  onFiles: (index: number, files: File[]) => void;
  onCrop: (index: number, crop: { x?: number; y?: number; zoom?: number }) => void;
  onClear: (index: number) => void;
  onOpenCamera: () => void;
  onRetakeAll: () => void;
  emptyEditable: number[];
  locked?: boolean;
}

export function PhotoPanel({ state, role, onSelect, onFiles, onCrop, onClear, onOpenCamera, onRetakeAll, emptyEditable, locked = false }: Props) {
  const layout = getLayout(state.layoutId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [dropActive, setDropActive] = useState(false);
  const [confirmRetake, setConfirmRetake] = useState(false);
  const mineCount = state.slots.filter((_, idx) => canEditSlot(layout, idx, role)).length;
  const allTaken = mineCount > 0 && emptyEditable.length === 0;
  const i = state.active;
  const photo = state.slots[i];
  const editable = canEditSlot(layout, i, role);

  return (
    <div className="photo-panel">
      {!locked && (
        <div className="btn-row photo-actions">
          <button type="button" className="btn btn-primary" onClick={onOpenCamera} disabled={emptyEditable.length === 0 && !editable}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 7h3l2-2h6l2 2h3v12H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            Open camera
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={!editable}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <circle cx="9" cy="10" r="2" />
              <path d="m21 16-5-5-9 9" />
            </svg>
            Choose <span className="label-long">from my </span>photos
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) onFiles(i, files);
              e.target.value = "";
            }}
          />
        </div>
      )}

      {allTaken && !locked && (
        <div className={`retake-bar${confirmRetake ? " confirm" : ""}`}>
          {confirmRetake ? (
            <>
              <span>Clear all {mineCount} and reshoot?</span>
              <button
                type="button"
                className="btn btn-small btn-primary"
                onClick={() => {
                  setConfirmRetake(false);
                  onRetakeAll();
                }}
              >
                Retake
              </button>
              <button type="button" className="btn-link" onClick={() => setConfirmRetake(false)}>
                Keep
              </button>
            </>
          ) : (
            <>
              <span>All squares are filled.</span>
              <button type="button" className="btn-link" onClick={() => setConfirmRetake(true)}>
                Retake all
              </button>
            </>
          )}
        </div>
      )}

      <h3 id="squares-label" className="sr-mobile">
        Squares
      </h3>
      <div className="slot-list" role="group" aria-labelledby="squares-label">
        {state.slots.map((s, idx) => {
          const mine = canEditSlot(layout, idx, role);
          return (
            <button
              key={idx}
              type="button"
              className="slot-thumb"
              aria-pressed={idx === i}
              aria-label={`Square ${idx + 1}${role && !mine ? ", theirs" : ""}${s ? ", filled" : ", empty"}`}
              onClick={() => onSelect(idx)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- local object URL, nothing to optimise */}
              {s ? <img src={s.url} alt="" /> : idx + 1}
              {role && <span className="owner">{mine ? "you" : "them"}</span>}
            </button>
          );
        })}
      </div>

      <section aria-labelledby="active-square" className={editable && !photo ? "desktop-only" : undefined}>
        <h3 id="active-square">
          Square {i + 1}
          {role && !editable && <span className="muted"> · theirs</span>}
        </h3>

        {locked && !photo ? (
          <p className="status">This square stays empty in this strip.</p>
        ) : !editable ? (
          <p className="muted">
            This square is for the other person ({layout.splitLabel[role === "a" ? "b" : "a"]}). It fills in here as soon as they add a photo.
          </p>
        ) : photo ? (
          <div>
            <p className="status">Drag the photo in the preview to reposition it, or use the sliders.</p>
            <div className="slider-row">
              <label htmlFor="zoom">Zoom</label>
              <input
                id="zoom"
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={photo.crop.zoom}
                onChange={(e) => onCrop(i, { zoom: Number(e.target.value) })}
              />
            </div>
            <div className="slider-row">
              <label htmlFor="pan-x">Left · right</label>
              <input id="pan-x" type="range" min={0} max={1} step={0.01} value={photo.crop.x} onChange={(e) => onCrop(i, { x: Number(e.target.value) })} />
            </div>
            <div className="slider-row">
              <label htmlFor="pan-y">Up · down</label>
              <input id="pan-y" type="range" min={0} max={1} step={0.01} value={photo.crop.y} onChange={(e) => onCrop(i, { y: Number(e.target.value) })} />
            </div>
            {!locked && (
              <div className="btn-row">
                <button type="button" className="btn btn-small" onClick={() => fileRef.current?.click()}>
                  Replace
                </button>
                <button type="button" className="btn btn-small btn-quiet" onClick={() => onClear(i)}>
                  Remove photo
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            className={`dropzone${dropActive ? " active" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDropActive(true);
            }}
            onDragLeave={() => setDropActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDropActive(false);
              const files = Array.from(e.dataTransfer.files);
              if (files.length) onFiles(i, files);
            }}
          >
            <p style={{ margin: "0 0 0.75rem" }}>This square is empty. Add a photo you already have, take a new one, or drop an image here.</p>
            <button type="button" className="btn btn-small btn-secondary" onClick={() => fileRef.current?.click()}>
              Choose from my photos
            </button>
            <p style={{ margin: "0.75rem 0 0" }}>
              <small>Tip: pick several at once and they fill the next empty squares in order.</small>
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
