import { beforeEach, describe, expect, it } from "vitest";
import type { StripSettings } from "@/lib/api-types";
import { DEFAULT_TEXT, type PhotoLabel } from "@/lib/text";
import { MemoryBlobStore } from "./blob";
import { HttpError } from "./http";
import { MemoryKV } from "./kv";
import { createSession, markPro, requireSession, toView, updateSettings, type Deps } from "./sessions";
import { settingsPatchSchema, settingsSchema } from "./validation";

const base: StripSettings = { frameId: "milk", filter: "none", caption: "", showDate: true, text: DEFAULT_TEXT, labels: [] };
const label = (text: string): PhotoLabel => ({ text, style: "tag", spot: 4, size: "md" });
let deps: Deps;

beforeEach(() => {
  deps = { kv: new MemoryKV(), blob: new MemoryBlobStore() };
});

async function booth(isPro = true) {
  const c = await createSession(deps, { layoutId: "side-by-side", settings: base }, isPro);
  return { a: () => requireSession(deps, c.id, c.creatorToken), b: () => requireSession(deps, c.id, c.guestToken) };
}

const status = (p: Promise<unknown>) => p.then(() => 200, (e: HttpError) => e.status);

describe("validation", () => {
  it("accepts old clients that send no text fields", () => {
    const parsed = settingsSchema.parse({ frameId: "milk", filter: "none", caption: "x", showDate: true });
    expect(parsed.text).toEqual(DEFAULT_TEXT);
    expect(parsed.labels).toEqual([]);
  });
  it("turns empty labels into null and strips control characters", () => {
    const parsed = settingsPatchSchema.parse({ labels: [{ text: "  ", style: "tag", spot: 0, size: "sm" }, { text: "hi\u0007", style: "bubble", spot: 8, size: "lg" }] });
    expect(parsed.labels).toEqual([null, { text: "hi", style: "bubble", spot: 8, size: "lg" }]);
  });
  it("rejects unknown fonts, colours, spots and extra keys", () => {
    expect(settingsPatchSchema.safeParse({ text: { ...DEFAULT_TEXT, font: "comic-sans" } }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({ text: { ...DEFAULT_TEXT, color: "red; background:url(x)" } }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({ labels: [{ text: "a", style: "tag", spot: 9, size: "md" }] }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({ isPro: true }).success).toBe(false);
  });
  it("adds no defaults to partial updates", () => {
    expect(settingsPatchSchema.parse({ labels: [] })).toEqual({ labels: [] });
  });
});

describe("text in shared booths", () => {
  it("lets the guest label only their own squares", async () => {
    const b = await booth();
    const guest = await b.b();
    await updateSettings(deps, guest, { labels: [label("not mine"), label("mine")] }, true);
    const view = (await b.a()).meta.settings.labels;
    expect(view[0]).toBeNull();
    expect(view[1]?.text).toBe("mine");
  });

  it("stops the guest changing the caption or fonts", async () => {
    const b = await booth();
    expect(await status(updateSettings(deps, await b.b(), { caption: "hi" }, true))).toBe(403);
    expect(await status(updateSettings(deps, await b.b(), { text: { ...DEFAULT_TEXT, font: "serif" } }, true))).toBe(403);
  });

  it("keeps the guest's labels when the creator saves the whole strip", async () => {
    const b = await booth();
    await updateSettings(deps, await b.b(), { labels: [null, label("guest")] }, true);
    await updateSettings(deps, await b.a(), { ...base, caption: "new", labels: [label("creator"), null] }, true);
    const labels = (await b.a()).meta.settings.labels;
    expect(labels[0]?.text).toBe("creator");
    expect(labels[1]?.text).toBe("guest");
  });

  it("requires Pro only for what the caller changes", async () => {
    const b = await booth(false);
    // Creator with Pro picks a Pro font.
    await updateSettings(deps, await b.a(), { text: { ...DEFAULT_TEXT, font: "marker" } }, true);
    // Guest without Pro clearing labels isn't blocked by the creator's font.
    expect(await status(updateSettings(deps, await b.b(), { labels: [] }, false))).toBe(200);
    // ...but adding words to a photo needs Pro.
    expect(await status(updateSettings(deps, await b.b(), { labels: [null, label("hi")] }, false))).toBe(402);
    // A free creator can't pick a Pro colour.
    expect(await status(updateSettings(deps, await b.a(), { text: { ...DEFAULT_TEXT, color: "#c8452f" } }, false))).toBe(402);
    // Free text options stay free.
    expect(await status(updateSettings(deps, await b.a(), { text: { ...DEFAULT_TEXT, subtitle: "Lisbon", dateStyle: "long" } }, false))).toBe(200);
  });

  it("shares Pro with everyone in the booth once anyone has it", async () => {
    const b = await booth(false);
    expect(await status(updateSettings(deps, await b.b(), { labels: [null, label("hi")] }, false))).toBe(402);
    // The creator opens the booth with Pro; now the guest can use Pro features here too.
    await markPro(deps, await b.a());
    const guest = await b.b();
    expect(toView(guest, null).boothPro).toBe(true);
    expect(await status(updateSettings(deps, guest, { labels: [null, label("hi")] }, false))).toBe(200);
  });

  it("marks the creator as Pro when they create the booth with Pro", async () => {
    const b = await booth(true);
    expect(toView(await b.b(), null).boothPro).toBe(true);
  });

  it("refuses to create a booth with Pro text without Pro", async () => {
    const pro = { ...base, text: { ...DEFAULT_TEXT, font: "script" as const } };
    expect(await status(createSession(deps, { layoutId: "classic-strip", settings: pro }, false))).toBe(402);
  });
});
