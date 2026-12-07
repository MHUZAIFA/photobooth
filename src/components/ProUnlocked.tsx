"use client";

import Link from "next/link";
import { FrameSwatch } from "./booth/FramePanel";
import { LayoutThumb } from "./booth/LayoutPicker";
import { Icon } from "./Icon";
import { MyCode } from "./ProPanel";
import { usePro, useProHint } from "./Providers";
import { isNewFrame } from "@/lib/drops";
import { FILTERS } from "@/lib/filters";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { isFreeGuide, POSES } from "@/lib/poses";
import { TEXT_FONTS } from "@/lib/text";
import { Loading, Skeleton, SkeletonButton, SkeletonLines } from "./Skeleton";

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

function BenefitSkeletons({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <span className="pro-benefit-icon">
            <Skeleton width={22} height={22} radius={6} />
          </span>
          <strong>
            <Skeleton width="55%" className="skeleton-text" />
          </strong>
          <span>
            <SkeletonLines lines={2} />
          </span>
        </li>
      ))}
    </>
  );
}

/** The buy page's own layout, with placeholders where its words and pictures go. */
function SalesSkeleton() {
  return (
    <Loading label="Loading Pro…" className="page section pro-page">
      <section className="pro-hero">
        <div className="pro-hero-copy">
          <Skeleton width={132} height={28} className="skeleton-pill" />
          <h1>
            <Skeleton width="88%" className="skeleton-text" />
            <Skeleton width="62%" className="skeleton-text" />
          </h1>
          <p className="lede">
            <SkeletonLines lines={3} last="40%" />
          </p>
          <div className="pro-buy">
            <Skeleton width={150} height={44} />
            <SkeletonButton className="btn btn-primary" width={190} />
          </div>
          <ul className="pro-trust">
            {[195, 185, 180].map((w, i) => (
              <li key={i}>
                <Skeleton width={w} className="skeleton-text" />
              </li>
            ))}
          </ul>
          <p className="pro-final-sale">
            <Skeleton width={230} className="skeleton-text" />
          </p>
        </div>
        <div className="pro-compare">
          {[0, 1].map((i) => (
            <figure key={i} className="compare-strip">
              <div className="compare-strip-img">
                <Skeleton />
              </div>
              <figcaption>
                <Skeleton width={40} className="skeleton-text" style={{ justifySelf: "center" }} />
                <Skeleton width={150} className="skeleton-text" />
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section className="pro-group">
        <header className="pro-group-head">
          <h2>
            <Skeleton width={190} className="skeleton-text" />
          </h2>
          <p>
            <Skeleton width={300} className="skeleton-text" />
          </p>
        </header>
        <ul className="pro-benefits">
          <BenefitSkeletons count={8} />
        </ul>
      </section>
    </Loading>
  );
}

/** The "Your Pro" page's own layout, for browsers that had Pro last time. */
function OwnerSkeleton() {
  return (
    <Loading label="Loading your Pro…" className="page section pro-unlocked">
      <header className="section-head">
        <p className="eyebrow unlocked-badge">
          <Skeleton width={130} className="skeleton-text" />
        </p>
        <h1>
          <Skeleton width={230} className="skeleton-text" />
        </h1>
        <p>
          <SkeletonLines lines={2} last="45%" />
        </p>
      </header>
      <ul className="pro-stats">
        {STATS.map((s) => (
          <li key={s.label}>
            <strong>
              <Skeleton width="1.6ch" className="skeleton-text" />
            </strong>
            <span>
              <Skeleton width="60%" className="skeleton-text" />
            </span>
          </li>
        ))}
      </ul>
      <section className="pro-code">
        <h2>
          <Skeleton width={220} className="skeleton-text" />
        </h2>
        <div className="pro-code-row">
          <Skeleton width={112} height={112} radius={8} />
          <div className="pro-code-text">
            <Skeleton width={230} height="1.15rem" />
            <Skeleton width={260} className="skeleton-text" />
          </div>
        </div>
        <p className="muted">
          <SkeletonLines lines={2} last="55%" />
        </p>
        <div className="btn-row">
          <SkeletonButton className="btn btn-small" width={100} />
          <SkeletonButton className="btn btn-small" width={200} />
        </div>
      </section>
      <ul className="pro-benefits pro-perks">
        <BenefitSkeletons count={PERKS.length} />
      </ul>
    </Loading>
  );
}

/** Pro members see what they have and a way into each thing; everyone else sees the offer. */
export function ProGate({ children }: { children: React.ReactNode }) {
  const { pro, loaded } = usePro();
  const hint = useProHint();
  if (!loaded) return hint ? <OwnerSkeleton /> : <SalesSkeleton />;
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
