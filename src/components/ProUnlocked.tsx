"use client";

import Link from "next/link";
import { FrameSwatch } from "./booth/FramePanel";
import { LayoutThumb } from "./booth/LayoutPicker";
import { Icon } from "./Icon";
import { MyCode } from "./ProPanel";
import { usePro } from "./Providers";
import { isNewFrame } from "@/lib/drops";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { isFreeGuide, POSES } from "@/lib/poses";
import { TEXT_FONTS } from "@/lib/text";

const PRO_LAYOUTS = LAYOUTS.filter((l) => l.pro);
const PRO_FRAMES = FRAMES.filter((f) => f.pro).sort((a, b) => Number(isNewFrame(b)) - Number(isNewFrame(a)));
const PRO_FONTS = TEXT_FONTS.filter((f) => f.pro);
const PRO_POSES = POSES.filter((p) => !isFreeGuide(p.id));

function TryLink({ href, name }: { href: string; name: string }) {
  return (
    <Link href={href} className="try-now" aria-label={`Try ${name} now`}>
      Try now <span aria-hidden="true">→</span>
    </Link>
  );
}

/** Pro members see what they have and a way into each thing; everyone else sees the offer. */
export function ProGate({ children }: { children: React.ReactNode }) {
  const { pro, loaded } = usePro();
  if (!loaded || !pro) return <>{children}</>;
  return (
    <div className="page section pro-unlocked">
      <header className="section-head">
        <p className="eyebrow unlocked-badge">
          <Icon name="star" size={16} filled /> Unlocked
        </p>
        <h1>Your Pro</h1>
        <p>Everything below is yours on this device. Pick one and start a strip with it.</p>
      </header>

      <section aria-labelledby="have-layouts" className="unlocked-group">
        <h2 id="have-layouts">Layouts</h2>
        <ul className="unlocked-list">
          {PRO_LAYOUTS.map((l) => (
            <li key={l.id} className="unlocked-item">
              <span className="unlocked-thumb">
                <LayoutThumb layout={l} height={52} maxWidth={52} />
              </span>
              <span className="unlocked-name">
                {l.name}
                <small>{l.blurb}</small>
              </span>
              <TryLink href={`/booth#layout=${l.id}`} name={l.name} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="have-frames" className="unlocked-group">
        <h2 id="have-frames">Frames</h2>
        <ul className="unlocked-list">
          {PRO_FRAMES.map((f) => (
            <li key={f.id} className="unlocked-item">
              <span className="unlocked-thumb">
                <FrameSwatch frame={f} />
              </span>
              <span className="unlocked-name">
                {f.name}
                {isNewFrame(f) && <span className="new-tag"> (New)</span>}
                <small>{f.mood}</small>
              </span>
              <TryLink href={`/booth#frame=${f.id}`} name={f.name} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="have-fonts" className="unlocked-group">
        <h2 id="have-fonts">Fonts</h2>
        <ul className="unlocked-list">
          {PRO_FONTS.map((f) => (
            <li key={f.id} className="unlocked-item">
              <span
                className="unlocked-thumb unlocked-font"
                style={f.cssVar ? { fontFamily: `var(${f.cssVar})`, fontWeight: f.weight } : undefined}
                aria-hidden="true"
              >
                Aa
              </span>
              <span className="unlocked-name">{f.name}</span>
              <TryLink href={`/booth#font=${f.id}`} name={`the ${f.name} font`} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="have-poses" className="unlocked-group">
        <h2 id="have-poses">Pose guides</h2>
        <ul className="unlocked-list">
          {PRO_POSES.map((p) => (
            <li key={p.id} className="unlocked-item">
              <span className="unlocked-name">
                {p.title}
                <small>{p.how}</small>
              </span>
              <TryLink href={`/booth#try=${p.id}`} name={p.title} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="have-more" className="unlocked-group">
        <h2 id="have-more">Also included</h2>
        <ul className="unlocked-perks">
          <li>No &ldquo;made with Side by Side&rdquo; line on your strips</li>
          <li>Text colours and words on a photo</li>
          <li>Pro works for everyone in a booth you share</li>
          <li>New frames each month</li>
        </ul>
      </section>

      <MyCode />
    </div>
  );
}
