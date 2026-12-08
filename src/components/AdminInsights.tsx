"use client";

import { useCallback, useEffect, useId, useState } from "react";
import type { InsightCount, Insights } from "@/lib/api-types";
import { adminApi } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { SkeletonList } from "./Skeleton";

const RANGES = [7, 30, 90] as const;
const nf = new Intl.NumberFormat();
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "–");
const shortDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
const money = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(amount / 100);

/** How the site is used: traffic, strips, Pro, feedback. Anonymous daily counts plus what the server already records. */
export function AdminInsights() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    (d: number) =>
      adminApi
        .insights(d)
        .then((r) => {
          setData(r);
          setError(null);
        })
        .catch((e) => setError(errorText(e, "The overview couldn't load."))),
    [],
  );

  useEffect(() => {
    void load(days);
  }, [load, days]);

  return (
    <section className="insights" aria-labelledby="insights-title">
      <div className="admin-feedback-head">
        <h2 id="insights-title">Overview</h2>
        <div className="ad-seg" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)}>
              {r} days
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-small" onClick={() => void load(days)}>
          Refresh
        </button>
      </div>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <SkeletonList rows={6} label="Loading…" />}
      {data && <Overview data={data} />}
    </section>
  );
}

function Overview({ data }: { data: Insights }) {
  const t = data.totals;
  const p = data.previous;
  const span = `${data.days} days`;
  const ratingNote = data.feedback.count ? `${data.feedback.count} rating${data.feedback.count > 1 ? "s" : ""}` : "No ratings yet";

  return (
    <>
      <p className="status">
        Last {span}, compared with the {span} before. Visits, strips and booth choices are anonymous daily counts, so days before they
        were switched on show zero. Days run midnight to midnight UTC.
      </p>

      <dl className="kpis">
        <Kpi label="Visits" value={t.visits} prev={p?.visits} />
        <Kpi label="Strips made" value={t.strips} prev={p?.strips} sub={`${pct(t.strips, t.visits)} of visits`} />
        <Kpi
          label="Pro sales"
          value={t.sales}
          prev={p?.sales}
          sub={data.revenue.length ? data.revenue.map((r) => money(r.amount, r.currency)).join(" + ") : "No revenue yet"}
        />
        <Kpi label="New accounts" value={t.signups} prev={p?.signups} />
        <div className="kpi">
          <dt>Average rating</dt>
          <dd className="kpi-value">{data.feedback.average !== null ? `${data.feedback.average.toFixed(1)} ★` : "–"}</dd>
          <dd className="kpi-sub">{ratingNote}</dd>
        </div>
      </dl>

      <div className="ins-grid">
        <DailyBars title="Visits per day" data={data.daily.map((d) => ({ day: d.day, value: d.visits }))} unit="visit" />
        <DailyBars title="Strips made per day" data={data.daily.map((d) => ({ day: d.day, value: d.strips }))} unit="strip" />
      </div>

      <Funnel steps={data.funnel} />

      <div className="ins-grid">
        <BarList title="How strips leave the booth" items={data.stripWays} total={t.strips} />
        <BarList title="Together or apart" items={data.modes} total={data.modes.reduce((s, m) => s + m.count, 0)} />
        <BarList title="Layouts" items={data.layouts} total={t.strips} />
        <BarList title="Frames" items={data.frames} total={t.strips} />
        <BarList title="Filters" items={data.filters} total={t.strips} />
        <BarList title="Page views" items={data.pages} total={data.pages.reduce((s, m) => s + m.count, 0)} />
      </div>

      <div className="ins-grid">
        <RatingSpread distribution={data.feedback.distribution} />
        <div className="ins-block">
          <BarList title="What people liked (4–5 stars)" items={data.feedback.loved} total={data.feedback.distribution[3] + data.feedback.distribution[4]} />
          <BarList title="What got in the way (1–3 stars)" items={data.feedback.fix} total={data.feedback.distribution.slice(0, 3).reduce((a, b) => a + b, 0)} />
        </div>
      </div>

      <section className="ins-block" aria-labelledby="ins-more">
        <h3 id="ins-more">Sharing and accounts</h3>
        <dl className="ins-facts">
          <Fact label="Shared booths started" value={t.sharedBooths} />
          <Fact label="Strips saved to an album" value={data.albumSaves} />
          <Fact label="Gallery submissions" value={t.gallerySubmits} />
          <Fact label="Waiting for review" value={data.gallery.pending} />
          <Fact label="In the public gallery" value={data.gallery.approved} />
          <Fact label="Checkouts started" value={t.checkouts} />
        </dl>
      </section>
    </>
  );
}

function Kpi({ label, value, prev, sub }: { label: string; value: number; prev?: number; sub?: string }) {
  return (
    <div className="kpi">
      <dt>{label}</dt>
      <dd className="kpi-value">{nf.format(value)}</dd>
      {sub && <dd className="kpi-sub">{sub}</dd>}
      {prev !== undefined && <Delta now={value} before={prev} />}
    </div>
  );
}

function Delta({ now, before }: { now: number; before: number }) {
  if (before === 0 && now === 0) return <dd className="kpi-delta">No change</dd>;
  if (before === 0) return <dd className="kpi-delta is-up">New this period</dd>;
  const change = Math.round(((now - before) / before) * 100);
  const dir = change > 0 ? "is-up" : change < 0 ? "is-down" : "";
  return (
    <dd className={`kpi-delta ${dir}`}>
      <span aria-hidden="true">{change > 0 ? "↑" : change < 0 ? "↓" : "→"}</span> {change > 0 ? "+" : ""}
      {change}% vs before
    </dd>
  );
}

function Fact({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{nf.format(value)}</dd>
    </div>
  );
}

const CHART_W = 600;
const CHART_H = 140;
const AXIS = 18;

function DailyBars({ title, data, unit }: { title: string; data: { day: string; value: number }[]; unit: string }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const slot = CHART_W / data.length;
  const gap = Math.min(4, slot * 0.25);
  const barW = Math.max(1, slot - gap);
  const plotH = CHART_H - AXIS;
  const h = hover === null ? null : data[hover];

  return (
    <figure className="ins-block ins-chart" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`}>
        <h3>{title}</h3>
        <span className="status">
          {nf.format(total)} in total{total > 0 ? ` · busiest day ${nf.format(max)}` : ""}
        </span>
      </figcaption>
      <div className="chart-wrap" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none" role="img" aria-label={`${title}: ${nf.format(total)} in total`}>
          <line x1="0" x2={CHART_W} y1={plotH} y2={plotH} className="chart-base" />
          <line x1="0" x2={CHART_W} y1="0.5" y2="0.5" className="chart-grid" />
          {data.map((d, i) => {
            const bh = d.value ? Math.max(2, (d.value / max) * (plotH - 4)) : 0;
            const x = i * slot + gap / 2;
            const r = Math.min(4, barW / 2, bh);
            const y = plotH - bh;
            return (
              <g key={d.day}>
                {bh > 0 && (
                  <path
                    className={`chart-bar${hover === i ? " is-hover" : ""}`}
                    d={`M${x},${plotH} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${plotH} Z`}
                  />
                )}
                <rect x={i * slot} y="0" width={slot} height={plotH} className="chart-hit" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        <div className="chart-axis" aria-hidden="true">
          <span>{shortDay(data[0].day)}</span>
          <span>{shortDay(data[data.length - 1].day)}</span>
        </div>
        <span className="chart-max" aria-hidden="true">
          {nf.format(max)}
        </span>
        {h && (
          <div className="chart-tip" style={{ left: `${((hover! + 0.5) / data.length) * 100}%` }}>
            <strong>
              {nf.format(h.value)} {unit}
              {h.value === 1 ? "" : "s"}
            </strong>
            <span>{shortDay(h.day)}</span>
          </div>
        )}
      </div>
      <details className="chart-table">
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">{title.replace(" per day", "")}</th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.day}>
                <td>{shortDay(d.day)}</td>
                <td>{nf.format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Funnel({ steps }: { steps: InsightCount[] }) {
  const top = Math.max(1, steps[0]?.count ?? 0);
  return (
    <section className="ins-block" aria-labelledby="funnel-title">
      <h3 id="funnel-title">From visit to purchase</h3>
      <ol className="funnel">
        {steps.map((s, i) => (
          <li key={s.id}>
            <span className="funnel-label">{s.label}</span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ width: `${(s.count / top) * 100}%` }} />
            </span>
            <span className="funnel-count">{nf.format(s.count)}</span>
            <span className="funnel-rate">{i === 0 || steps[i - 1].count === 0 ? "" : `${pct(s.count, steps[i - 1].count)} of previous`}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function BarList({ title, items, total, limit = 6 }: { title: string; items: InsightCount[]; total: number; limit?: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="ins-block">
      <h3>{title}</h3>
      {items.every((i) => i.count === 0) ? (
        <p className="status">Nothing yet.</p>
      ) : (
        <ul className="bar-list">
          {shown.map((i) => (
            <li key={i.id}>
              <span className="bar-label">{i.label}</span>
              <span className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${(i.count / max) * 100}%` }} />
              </span>
              <span className="bar-count">
                {nf.format(i.count)} <span className="muted">{pct(i.count, total)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {items.length > limit && (
        <button type="button" className="btn-link" onClick={() => setAll((a) => !a)}>
          {all ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </section>
  );
}

function RatingSpread({ distribution }: { distribution: number[] }) {
  const items = [5, 4, 3, 2, 1].map((n) => ({ id: String(n), label: `${n} ★`, count: distribution[n - 1] ?? 0 }));
  return <BarList title="Ratings" items={items} total={distribution.reduce((a, b) => a + b, 0)} limit={5} />;
}
