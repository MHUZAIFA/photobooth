import "server-only";
import type { InsightCount, Insights, InsightTotals } from "@/lib/api-types";
import { FIX_TOPICS, LOVE_TOPICS } from "@/lib/feedbackTopics";
import { FILTERS } from "@/lib/filters";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { BOOTH_MODES, STRIP_WAYS } from "@/lib/usage";
import { auditEvents, type AuditEvent } from "./audit";
import { recentFeedback } from "./feedback";
import type { KV } from "./kv";
import { dayOf, readUsage, USAGE_RETENTION_DAYS } from "./usage";

const DAY_MS = 24 * 60 * 60 * 1000;

const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/booth": "Booth",
  "/poses": "Pose ideas",
  "/gallery": "Gallery",
  "/pro": "Pro",
  "/album": "My album",
  "/feedback": "Feedback",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/s": "Shared strip links",
  "/c": "Shared booth links",
  "/other": "Other pages",
};

type Counts = Record<string, number>;

function merge(days: { counts: Counts }[]): Counts {
  const out: Counts = {};
  for (const d of days) for (const [k, v] of Object.entries(d.counts)) out[k] = (out[k] ?? 0) + v;
  return out;
}

const sumPrefix = (c: Counts, prefix: string) => Object.entries(c).reduce((s, [k, v]) => (k.startsWith(prefix) ? s + v : s), 0);

function breakdown(c: Counts, prefix: string, items: readonly { id: string; label?: string; name?: string }[], keepZero = false): InsightCount[] {
  return items
    .map((i) => ({ id: i.id, label: i.label ?? i.name ?? i.id, count: c[`${prefix}:${i.id}`] ?? 0 }))
    .filter((i) => keepZero || i.count > 0)
    .sort((a, b) => b.count - a.count);
}

/** Payments are logged once per checkout, but count each checkout once to be safe. */
function uniquePayments(events: AuditEvent[]): AuditEvent[] {
  const seen = new Set<string>();
  return events.filter((e) => {
    if (e.action !== "payment.completed") return false;
    const id = e.target ?? `${e.at}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function totals(c: Counts, events: AuditEvent[]): InsightTotals {
  const n = (action: string) => events.filter((e) => e.action === action).length;
  return {
    visits: c.visit ?? 0,
    boothOpens: c.booth ?? 0,
    strips: sumPrefix(c, "strip:"),
    sharedBooths: n("booth.created"),
    proViews: (c.pro ?? 0) + (c["view:/pro"] ?? 0),
    checkouts: n("checkout.started"),
    sales: uniquePayments(events).length,
    signups: n("account.created"),
    gallerySubmits: n("gallery.submitted"),
  };
}

export async function buildInsights(kv: KV, days: number, now = Date.now()): Promise<Insights> {
  const withPrevious = days * 2 <= USAGE_RETENTION_DAYS;
  const span = withPrevious ? days * 2 : days;
  const [usage, events, feedback, pending, approved] = await Promise.all([
    readUsage(kv, span, now),
    auditEvents(kv, ["content", "payment", "account"], span, now),
    recentFeedback(kv, 500),
    kv.zcard("sbs:gal:pending"),
    kv.zcard("sbs:gal:approved"),
  ]);

  const current = usage.slice(-days);
  const currentDays = new Set(current.map((d) => d.day));
  const inCurrent = events.filter((e) => currentDays.has(dayOf(e.at)));
  const c = merge(current);
  const t = totals(c, inCurrent);

  let previous: InsightTotals | null = null;
  if (withPrevious) {
    const before = usage.slice(0, usage.length - days);
    const beforeDays = new Set(before.map((d) => d.day));
    previous = totals(
      merge(before),
      events.filter((e) => beforeDays.has(dayOf(e.at))),
    );
  }

  const payments = uniquePayments(inCurrent);
  const salesByDay = new Map<string, number>();
  const revenue = new Map<string, number>();
  for (const p of payments) {
    salesByDay.set(dayOf(p.at), (salesByDay.get(dayOf(p.at)) ?? 0) + 1);
    const amount = Number(p.detail?.amount ?? 0);
    const currency = String(p.detail?.currency ?? "usd");
    if (amount > 0) revenue.set(currency, (revenue.get(currency) ?? 0) + amount);
  }

  const since = now - days * DAY_MS;
  const recent = feedback.filter((f) => f.createdAt >= since);
  const distribution = [1, 2, 3, 4, 5].map((n) => recent.filter((f) => f.rating === n).length);
  const topicCounts = (pick: (r: number) => boolean, list: readonly { id: string; label: string }[]) => {
    const tc: Counts = {};
    for (const f of recent) if (pick(f.rating)) for (const id of f.topics ?? []) tc[`t:${id}`] = (tc[`t:${id}`] ?? 0) + 1;
    return breakdown(tc, "t", list);
  };

  return {
    days,
    daily: current.map((d) => ({
      day: d.day,
      visits: d.counts.visit ?? 0,
      strips: sumPrefix(d.counts, "strip:"),
      sales: salesByDay.get(d.day) ?? 0,
    })),
    totals: t,
    previous,
    revenue: [...revenue].map(([currency, amount]) => ({ currency, amount })),
    funnel: [
      { id: "visits", label: "Visited the site", count: t.visits },
      { id: "booth", label: "Opened the booth", count: t.boothOpens },
      { id: "strips", label: "Made a strip", count: t.strips },
      { id: "pro", label: "Looked at Pro", count: t.proViews },
      { id: "checkout", label: "Started checkout", count: t.checkouts },
      { id: "paid", label: "Paid", count: t.sales },
    ],
    stripWays: breakdown(c, "strip", STRIP_WAYS, true),
    modes: breakdown(c, "mode", BOOTH_MODES, true),
    layouts: breakdown(c, "layout", LAYOUTS),
    frames: breakdown(c, "frame", FRAMES),
    filters: breakdown(c, "filter", FILTERS),
    pages: breakdown(
      c,
      "view",
      Object.entries(PAGE_NAMES).map(([id, label]) => ({ id, label })),
    ),
    feedback: {
      count: recent.length,
      average: recent.length ? recent.reduce((s, f) => s + f.rating, 0) / recent.length : null,
      distribution,
      loved: topicCounts((r) => r >= 4, LOVE_TOPICS),
      fix: topicCounts((r) => r <= 3, FIX_TOPICS),
    },
    gallery: { pending, approved },
    albumSaves: inCurrent.filter((e) => e.action === "strip.saved" && e.detail?.inAlbum === true).length,
  };
}
