"use client";

import { CAPTION_MAX, type StripSettings } from "@/lib/api-types";
import { canEditSlot, getLayout, type Role } from "@/lib/layouts";
import {
  DATE_CUSTOM_MAX,
  LABEL_MAX,
  SUBTITLE_MAX,
  TEXT_COLORS,
  TEXT_FONTS,
  type LabelSpot,
  type LabelStyle,
  type PhotoLabel,
  type TextSettings,
  type TextSize,
} from "@/lib/text";
import type { BoothState } from "./state";

interface Props {
  state: BoothState;
  role: Role | null;
  isPro: boolean;
  /** The guest in a shared booth can't change the caption, but can label their own photos. */
  stripReadOnly: boolean;
  onSettings: (patch: Partial<StripSettings>) => void;
  onText: (patch: Partial<TextSettings>) => void;
  onLabel: (index: number, label: PhotoLabel | null) => void;
  onSelect: (index: number) => void;
}

const SIZES: { id: TextSize; name: string }[] = [
  { id: "sm", name: "Small" },
  { id: "md", name: "Medium" },
  { id: "lg", name: "Large" },
];

const LABEL_STYLES: { id: LabelStyle; name: string }[] = [
  { id: "bubble", name: "Speech bubble" },
  { id: "tag", name: "Dark tag" },
  { id: "plain", name: "Marker" },
];

const FONTS_FREE_FIRST = [...TEXT_FONTS].sort((x, y) => Number(x.pro) - Number(y.pro));

const SPOT_NAMES = ["Top left", "Top", "Top right", "Left", "Centre", "Right", "Bottom left", "Bottom", "Bottom right"];

function ProBadge({ show }: { show: boolean }) {
  return show ? (
    <span className="badge badge-pro" style={{ marginLeft: "0.4rem" }}>
      Pro
    </span>
  ) : null;
}

export function TextPanel({ state, role, isPro, stripReadOnly, onSettings, onText, onLabel, onSelect }: Props) {
  const { settings } = state;
  const t = settings.text;
  const layout = getLayout(state.layoutId);
  const i = state.active;
  const label = settings.labels[i] ?? null;
  const canLabel = canEditSlot(layout, i, role);
  const draft: PhotoLabel = label ?? { text: "", style: "bubble", spot: 1, size: "md" };
  const setLabel = (patch: Partial<PhotoLabel>) => {
    const next = { ...draft, ...patch };
    onLabel(i, next.text ? next : null);
  };

  return (
    <div className="groups">
      {/* ---------------- Strip text ---------------- */}
      <fieldset className="groups" disabled={stripReadOnly}>
        <legend className="visually-hidden">Strip text</legend>
        {stripReadOnly && (
          <p className="note" style={{ marginBottom: "1rem" }}>
            The person who started this booth writes the caption. You can still add words to your own photos below.
          </p>
        )}

        <div className="group">
          <div className="field">
            <label htmlFor="caption">
              Caption <span className="field-hint">(up to {CAPTION_MAX} characters)</span>
            </label>
            <input
              id="caption"
              type="text"
              maxLength={CAPTION_MAX}
              value={settings.caption}
              placeholder="e.g. first snow, together"
              onChange={(e) => onSettings({ caption: e.target.value })}
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label htmlFor="subtitle">
              Second line <span className="field-hint">(optional, smaller: a place, your names…)</span>
            </label>
            <input
              id="subtitle"
              type="text"
              maxLength={SUBTITLE_MAX}
              value={t.subtitle}
              placeholder="e.g. Lisbon · Maya & Sam"
              onChange={(e) => onText({ subtitle: e.target.value })}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="group">
          <h3 id="font-label">Caption font</h3>
          <div className="chips" role="radiogroup" aria-labelledby="font-label">
            {FONTS_FREE_FIRST.map((f) => (
              <label key={f.id} className="chip">
                <input type="radio" name="text-font" checked={t.font === f.id} onChange={() => onText({ font: f.id })} />
                <span style={f.cssVar ? { fontFamily: `var(${f.cssVar})`, fontWeight: f.weight } : undefined}>
                  {f.name}
                  {f.pro && !isPro && " ★"}
                </span>
              </label>
            ))}
          </div>
          {!isPro && <p className="status desktop-only">★ fonts are part of Pro. You can try them here first.</p>}
        </div>

        <div className="group">
          <h3 id="size-label">Text size</h3>
          <div className="chips" role="radiogroup" aria-labelledby="size-label">
            {SIZES.map((s) => (
              <label key={s.id} className="chip">
                <input type="radio" name="text-size" checked={t.size === s.id} onChange={() => onText({ size: s.id })} />
                <span>{s.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="group">
          <label className="check">
            <input type="checkbox" checked={settings.showDate} onChange={(e) => onSettings({ showDate: e.target.checked })} />
            <span>Show a date</span>
          </label>
          {settings.showDate && (
            <div className="date-styles" role="radiogroup" aria-label="Date style">
              <label className="check">
                <input type="radio" name="date-style" checked={t.dateStyle === "dots"} onChange={() => onText({ dateStyle: "dots" })} />
                <span className="mono">05 · 12 · 26</span>
              </label>
              <label className="check">
                <input type="radio" name="date-style" checked={t.dateStyle === "long"} onChange={() => onText({ dateStyle: "long" })} />
                <span>5 December 2026</span>
              </label>
              <label className="check">
                <input type="radio" name="date-style" checked={t.dateStyle === "custom"} onChange={() => onText({ dateStyle: "custom" })} />
                <span>My own text</span>
              </label>
              {t.dateStyle === "custom" && (
                <input
                  type="text"
                  aria-label="Your own date text"
                  maxLength={DATE_CUSTOM_MAX}
                  value={t.dateCustom}
                  placeholder="e.g. summer '26"
                  onChange={(e) => onText({ dateCustom: e.target.value })}
                />
              )}
            </div>
          )}
        </div>

        <div className="group">
          <h3 id="color-label">
            Text colour
            <ProBadge show={!isPro} />
          </h3>
          <div className="chips" role="radiogroup" aria-labelledby="color-label">
            <label className="chip">
              <input type="radio" name="text-color" checked={t.color === "auto"} onChange={() => onText({ color: "auto" })} />
              <span>Match frame</span>
            </label>
            {TEXT_COLORS.map((c) => (
              <label key={c.id} className="chip color-chip" title={c.name}>
                <input type="radio" name="text-color" checked={t.color === c.id} onChange={() => onText({ color: c.id })} aria-label={c.name} />
                <span style={{ background: c.id }} aria-hidden="true" />
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      {/* ---------------- Words on a photo ---------------- */}
      <section className="group" aria-labelledby="label-title">
        <h3 id="label-title">
          Words on a photo
          <ProBadge show={!isPro} />
        </h3>
        <p className="status" style={{ marginTop: "-0.25rem" }}>
          Pick a square, then type a little speech bubble or tag for it.
        </p>
        <div className="slot-list" role="group" aria-label="Choose a square to label">
          {state.slots.map((s, idx) => (
            <button
              key={idx}
              type="button"
              className="slot-thumb"
              aria-pressed={idx === i}
              aria-label={`Square ${idx + 1}${settings.labels[idx] ? `, labelled "${settings.labels[idx]!.text}"` : ""}`}
              onClick={() => onSelect(idx)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {s ? <img src={s.url} alt="" /> : idx + 1}
              {settings.labels[idx] && <span className="owner">Aa</span>}
            </button>
          ))}
        </div>

        {!canLabel ? (
          <p className="muted">Square {i + 1} belongs to the other person, so they write its words.</p>
        ) : (
          <div style={{ display: "grid", gap: "0.9rem" }}>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="label-text">
                Words for square {i + 1} <span className="field-hint">(up to {LABEL_MAX} characters)</span>
              </label>
              <input
                id="label-text"
                type="text"
                maxLength={LABEL_MAX}
                value={draft.text}
                placeholder="e.g. before coffee"
                onChange={(e) => setLabel({ text: e.target.value })}
                autoComplete="off"
              />
            </div>
            {label && (
              <>
                <div className="chips" role="radiogroup" aria-label="Label style">
                  {LABEL_STYLES.map((s) => (
                    <label key={s.id} className="chip">
                      <input type="radio" name="label-style" checked={draft.style === s.id} onChange={() => setLabel({ style: s.id })} />
                      <span>{s.name}</span>
                    </label>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "1.5rem", alignItems: "start", flexWrap: "wrap" }}>
                  <div>
                    <p id="spot-label" className="status" style={{ margin: "0 0 0.35rem" }}>
                      Position
                    </p>
                    <div className="spot-grid" role="radiogroup" aria-labelledby="spot-label">
                      {SPOT_NAMES.map((name, s) => (
                        <label key={s} className="spot" title={name}>
                          <input
                            type="radio"
                            name="label-spot"
                            checked={draft.spot === s}
                            onChange={() => setLabel({ spot: s as LabelSpot })}
                            aria-label={name}
                          />
                          <span aria-hidden="true" />
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p id="lsize-label" className="status" style={{ margin: "0 0 0.35rem" }}>
                      Size
                    </p>
                    <div className="chips" role="radiogroup" aria-labelledby="lsize-label">
                      {SIZES.map((s) => (
                        <label key={s.id} className="chip">
                          <input type="radio" name="label-size" checked={draft.size === s.id} onChange={() => setLabel({ size: s.id })} />
                          <span>{s.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <button type="button" className="btn btn-small btn-quiet" onClick={() => onLabel(i, null)}>
                    Remove words from square {i + 1}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
