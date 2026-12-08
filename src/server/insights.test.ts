import { describe, expect, it } from "vitest";
import { isUsageField, usageRoute } from "@/lib/usage";
import { buildInsights } from "./insights";
import { MemoryKV } from "./kv";
import { readUsage, recordUsage } from "./usage";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 7, 12);

describe("usage events", () => {
  it("accepts known events and refuses made-up ones", () => {
    for (const ok of ["visit", "booth", "pro", "view:/booth", "strip:download", "mode:apart", "layout:classic-strip", "frame:milk", "filter:mono"])
      expect(isUsageField(ok), ok).toBe(true);
    for (const bad of ["", "visit:x", "view:/secret", "strip:steal", "layout:nope", "frame:", "x:y", "mode:solo"]) expect(isUsageField(bad), bad).toBe(false);
  });

  it("folds paths into sections", () => {
    expect(usageRoute("/")).toBe("/");
    expect(usageRoute("/s/abc123")).toBe("/s");
    expect(usageRoute("/somewhere/else")).toBe("/other");
  });

  it("adds up per day and drops unknown events", async () => {
    const kv = new MemoryKV(() => now);
    expect(await recordUsage(kv, ["visit", "visit", "nope", "strip:print"], now)).toBe(3);
    await recordUsage(kv, ["visit"], now - DAY);
    const days = await readUsage(kv, 2, now);
    expect(days.map((d) => d.counts)).toEqual([{ visit: 1 }, { visit: 2, "strip:print": 1 }]);
  });
});

describe("insights", () => {
  it("builds totals, the funnel and breakdowns, with the period before for comparison", async () => {
    const kv = new MemoryKV(() => now);
    await recordUsage(kv, ["visit", "visit", "visit", "booth", "booth", "strip:download", "layout:classic-strip", "frame:milk", "mode:together"], now);
    await recordUsage(kv, ["visit"], now - 10 * DAY);
    const at = (d: number) => now - d * DAY;
    const push = (category: string, day: number, entry: object) =>
      kv.lpushTrim(`sbs:audit:${category}:${new Date(at(day)).toISOString().slice(0, 10)}`, JSON.stringify({ at: at(day), category, actor: "guest", ...entry }), 1000);
    await push("payment", 0, { action: "payment.completed", target: "cs_1", detail: { amount: 499, currency: "usd" } });
    await push("payment", 0, { action: "payment.completed", target: "cs_1", detail: { amount: 499, currency: "usd" } });
    await push("payment", 0, { action: "checkout.started", target: "cs_1" });
    await push("account", 9, { action: "account.created" });
    await kv.lpushTrim("sbs:feedback", JSON.stringify({ rating: 5, message: "", email: "a@b.co", topics: ["easy"], page: "/", createdAt: at(1) }), 500);

    const r = await buildInsights(kv, 7, now);
    expect(r.daily).toHaveLength(7);
    expect(r.totals).toMatchObject({ visits: 3, boothOpens: 2, strips: 1, sales: 1, checkouts: 1, signups: 0 });
    expect(r.previous).toMatchObject({ visits: 1, signups: 1 });
    expect(r.revenue).toEqual([{ currency: "usd", amount: 499 }]);
    expect(r.funnel.map((s) => s.count)).toEqual([3, 2, 1, 0, 1, 1]);
    expect(r.layouts[0]).toMatchObject({ id: "classic-strip", count: 1 });
    expect(r.stripWays.find((w) => w.id === "download")?.count).toBe(1);
    expect(r.feedback).toMatchObject({ count: 1, average: 5, distribution: [0, 0, 0, 0, 1] });
    expect(r.feedback.loved[0]).toMatchObject({ id: "easy", count: 1 });
  });

  it("has no comparison for the longest range", async () => {
    expect((await buildInsights(new MemoryKV(() => now), 90, now)).previous).toBeNull();
  });
});
