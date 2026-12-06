import type { Metadata } from "next";
import { FrameSwatch } from "@/components/booth/FramePanel";
import { LayoutThumb } from "@/components/booth/LayoutPicker";
import { PlanTable } from "@/components/PlanTable";
import { PriceTag } from "@/components/PriceTag";
import { ProGate } from "@/components/ProUnlocked";
import { BuyButton, MyCode, RestoreForm } from "@/components/ProPanel";
import { isNewFrame } from "@/lib/drops";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";

export const metadata: Metadata = {
  title: "Pro unlock",
  description: "Unlock every layout, frame and font with a one-time payment. No subscription, no account.",
};

export default function ProPage() {
  const proLayouts = LAYOUTS.filter((l) => l.pro);
  const proFrames = [...FRAMES.filter((f) => f.pro)].sort((a, b) => Number(isNewFrame(b)) - Number(isNewFrame(a)));
  return (
    <ProGate>
      <div className="page section">
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div>
            <h1>Side by Side Pro</h1>
            <p className="lede">
              All layouts, frames and fonts, plus the new frames added each month. Your strips won&apos;t have the &ldquo;made with Side by Side&rdquo; line.
              You pay once and can use it on all your devices.
            </p>
            <PriceTag size="lg" />
            <div style={{ marginTop: "0.75rem" }}>
              <BuyButton />
            </div>
            <p className="muted" style={{ fontSize: "0.9rem", marginTop: "1rem" }}>
              No subscription, no account. Secure checkout by Stripe; we never see your card.
            </p>
          </div>
          <MyCode />
        </div>

        <section className="section" aria-labelledby="pro-share">
          <h2 id="pro-share">Sharing a booth</h2>
          <p style={{ maxWidth: "40rem" }}>
            When you start a booth with someone far away, they can use Pro layouts, frames and fonts in that booth too, without buying anything.
          </p>
        </section>

        <section aria-labelledby="pro-layouts">
          <h2 id="pro-layouts">Layouts included with Pro</h2>
          <div className="option-grid">
            {proLayouts.map((l) => (
              <div key={l.id} className="option" style={{ cursor: "default" }}>
                <LayoutThumb layout={l} />
                <span>
                  {l.name}
                  <br />
                  <small>{l.blurb}</small>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="pro-frames">
          <h2 id="pro-frames">Frames included with Pro</h2>
          <div className="option-grid">
            {proFrames.map((f) => (
              <div key={f.id} className="option" style={{ cursor: "default" }}>
                <FrameSwatch frame={f} />
                <span>
                  {f.name}
                  {isNewFrame(f) && <span className="new-tag"> (New)</span>}
                  <br />
                  <small>{f.mood}</small>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="compare-plans">
          <h2 id="compare-plans" className="visually-hidden">
            Free vs Pro
          </h2>
          <PlanTable />
        </section>

        <section id="restore" className="section" aria-labelledby="restore-title" style={{ scrollMarginTop: "6rem" }}>
          <div className="card glass" style={{ maxWidth: 560 }}>
            <h2 id="restore-title">Already paid? Unlock this device</h2>
            <RestoreForm />
          </div>
        </section>
      </div>
    </ProGate>
  );
}
