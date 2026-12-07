"use client";

import Link from "next/link";
import { FrameSwatch } from "./booth/FramePanel";
import { LayoutThumb } from "./booth/LayoutPicker";
import { Icon } from "./Icon";
import { MyCode } from "./ProPanel";
import { usePro } from "./Providers";
import { isNewFrame } from "@/lib/drops";
import { FILTERS } from "@/lib/filters";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { isFreeGuide, POSES } from "@/lib/poses";
import { TEXT_FONTS } from "@/lib/text";
import { Loading, Skeleton, SkeletonLines } from "./Skeleton";

const PRO_LAYOUTS = LAYOUTS.filter((l) => l.pro);
const PRO_FRAMES = FRAMES.filter((f) => f.pro).sort((a, b) => Number(isNewFrame(b)) - Number(isNewFrame(a)));
const PRO_FONTS = TEXT_FONTS.filter((f) => f.pro);
const PRO_POSES = POSES.filter((p) => !isFreeGuide(p.id));
const PRO_FILTERS = FILTERS.filter((f) => f.pro);

const STATS = [
  { n: LAYOUTS.length, label: "layouts" },
  { n: FRAMES.length, label: "frames" },
  { n: PRO_FILTERS.length, label: "trend filters" },
  { n: PRO_FONTS.length, label: "extra fonts" },
  { n: PRO_POSES.length, label: "pose guides" },
];

const PERKS: { icon: Parameters<typeof Icon>[0]["name"]; title: string; body: string }[] = [
  { icon: "check", title: "No “made with” line", body: "Nothing printed along the bottom of your strips." },
  { icon: "image", title: "New frames every month", body: "They appear here with a (New) tag, at no extra cost." },
  { icon: "bookmark", title: "Unlimited album", body: "Every strip you save stays in My album until you delete it." },
  { icon: "users", title: "Pro for your person too", body: "Make a strip together and one other person gets Pro on their account, free." },
  { icon: "phone", title: "On all your devices", body: "Sign in, or enter your restore code, on any phone or computer." },
];

function TryLink({ href, name }: { href: string; name: string }) {
  return (
    <Link href={href} className="try-now" aria-label={`Try ${name} now`}>
      Try now <span aria-hidden="true">→</span>
    </Link>
  );
}

function ProPageSkeleton() {
  return (
    <Loading label="Checking your Pro…" className="page section">
      <div className="pro-skeleton-hero">
        <div className="pro-skeleton-copy">
          <Skeleton width={130} height={24} className="skeleton-pill" />
          <Skeleton width="85%" height={46} />
          <Skeleton width="60%" height={46} />
          <SkeletonLines lines={2} width="90%" />
          <Skeleton width={190} height={46} className="skeleton-pill" style={{ marginTop: "0.5rem" }} />
        </div>
        <div className="pro-skeleton-strips">
          <Skeleton width={110} height={340} radius={4} />
          <Skeleton width={110} height={340} radius={4} />
        </div>
      </div>
      <div className="pro-skeleton-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="skeleton-row" aria-hidden="true">
            <Skeleton width={28} height={28} radius={8} />
            <SkeletonLines lines={2} />
          </span>
        ))}
      </div>
    </Loading>
  );
}

/** Pro members see what they have and a way into each thing; everyone else sees the offer. */
export function ProGate({ children }: { children: React.ReactNode }) {
  const { pro, loaded } = usePro();
  if (!loaded) return <ProPageSkeleton />;
  if (!pro) return <>{children}</>;
  return (
    <div className="page section pro-unlocked">
      <header className="section-head">
        <p className="eyebrow unlocked-badge">
          <Icon name="star" size={16} filled /> Unlocked for good
        </p>
        <h1>Your Pro</h1>
        <p>Thank you for getting Pro. Everything below is yours, with nothing to renew. Tap Try now to start a strip with it.</p>
      </header>

      <ul className="pro-stats" aria-label="What Pro includes">
        {STATS.map((s) => (
          <li key={s.label}>
            <strong>{s.n}</strong>
            <span>{s.label}</span>
          </li>
        ))}
      </ul>

      <MyCode />

      <ul className="pro-benefits pro-perks">
        {PERKS.map((p) => (
          <li key={p.title}>
            <span className="pro-benefit-icon">
              <Icon name={p.icon} size={22} />
            </span>
            <strong>{p.title}</strong>
            <span>{p.body}</span>
          </li>
        ))}
      </ul>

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

      <section aria-labelledby="have-filters" className="unlocked-group">
        <h2 id="have-filters">Trend filters</h2>
        <ul className="unlocked-list">
          {PRO_FILTERS.map((f) => (
            <li key={f.id} className="unlocked-item">
              <span className="unlocked-thumb unlocked-filter" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/photos/samples/5225487.jpg" alt="" style={{ filter: f.css }} />
              </span>
              <span className="unlocked-name">{f.name}</span>
              <TryLink href={`/booth#filter=${f.id}`} name={`the ${f.name} filter`} />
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
    </div>
  );
}
