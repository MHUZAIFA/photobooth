"use client";

import type { ProItem, ProItemKind, ProItemStep } from "@/lib/proItems";

interface Props {
  items: ProItem[];
  canFix: (kind: ProItemKind) => boolean;
  onFix: (kind: ProItemKind) => void;
  onFixAll: () => void;
  onChange: (step: ProItemStep) => void;
}

const STEP_NAME: Record<ProItemStep, string> = { layout: "Layout", frame: "Frame", text: "Text" };

export function ProItemsList({ items, canFix, onFix, onFixAll, onChange }: Props) {
  if (items.length === 0) {
    return <p className="note pro-items-done">Your strip only uses free options now, so it downloads without asking.</p>;
  }
  const fixable = items.filter((i) => canFix(i.kind));
  return (
    <section className="pro-items" aria-labelledby="pro-items-title">
      <h3 id="pro-items-title">Pro things in this strip</h3>
      <p className="muted">Keep them with Pro, or swap them for free options.</p>
      <ul>
        {items.map((item) => (
          <li key={item.kind}>
            <span className="pro-items-name">
              <span className="chip-pro">Pro</span>
              {item.title}
            </span>
            <span className="pro-items-actions">
              <button type="button" className="btn btn-small btn-quiet" onClick={() => onChange(item.step)}>
                Change in {STEP_NAME[item.step]}
              </button>
              {canFix(item.kind) && (
                <button type="button" className="btn btn-small" onClick={() => onFix(item.kind)}>
                  {item.freeLabel}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {fixable.length > 1 && (
        <button type="button" className="btn btn-small btn-secondary" onClick={onFixAll}>
          Switch everything to free
        </button>
      )}
    </section>
  );
}
