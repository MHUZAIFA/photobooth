import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MemoryBlobStore } from "./blob";
import { feedbackEmail, recentFeedback, recordFeedback } from "./feedback";
import { HttpError } from "./http";
import { MemoryKV } from "./kv";
import type { Deps } from "./sessions";
import { claimStrip, createStrip, deleteStrip, getStrip, GUEST_STRIP_TTL_SECONDS, listAlbum } from "./strips";

const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 7, 7]);
let clock = 5_000_000;
let deps: Deps & { blob: MemoryBlobStore; kv: MemoryKV };

beforeEach(() => {
  clock = 5_000_000;
  deps = { kv: new MemoryKV(() => clock), blob: new MemoryBlobStore(), now: () => clock };
});

describe("hosted strips", () => {
  it("guest copies expire after 24 hours and carry a one-day blob TTL", async () => {
    const { record, deleteKey } = await createStrip(deps, jpeg(), { owner: null, caption: "hi" });
    expect(deleteKey).toBeTruthy();
    expect(record.pathname.startsWith("copies/")).toBe(true);
    expect(deps.blob.files.get(record.pathname)?.ttlDays).toBe(1);
    clock += GUEST_STRIP_TTL_SECONDS * 1000 - 1000;
    expect(await getStrip(deps, record.id)).not.toBeNull();
    clock += 2000;
    expect(await getStrip(deps, record.id)).toBeNull();
  });

  it("signed-in strips never expire and appear in the owner's album only", async () => {
    const { record, deleteKey } = await createStrip(deps, jpeg(), { owner: "user_1", caption: "us" });
    expect(deleteKey).toBeNull();
    expect(record.expiresAt).toBeNull();
    expect(deps.blob.files.get(record.pathname)?.ttlDays).toBeNull();
    expect(record.pathname).not.toContain("user_1");
    clock += 365 * 24 * 3600 * 1000;
    expect((await listAlbum(deps, "user_1")).map((s) => s.id)).toEqual([record.id]);
    expect(await listAlbum(deps, "user_2")).toEqual([]);
  });

  it("only the owner or the delete-key holder can delete", async () => {
    const mine = await createStrip(deps, jpeg(), { owner: "user_1", caption: "" });
    await expect(deleteStrip(deps, mine.record.id, { userId: "user_2", deleteKey: null })).rejects.toBeInstanceOf(HttpError);
    await deleteStrip(deps, mine.record.id, { userId: "user_1", deleteKey: null });
    expect(await getStrip(deps, mine.record.id)).toBeNull();

    const guest = await createStrip(deps, jpeg(), { owner: null, caption: "" });
    await expect(deleteStrip(deps, guest.record.id, { userId: null, deleteKey: "wrong" })).rejects.toBeInstanceOf(HttpError);
    await deleteStrip(deps, guest.record.id, { userId: null, deleteKey: guest.deleteKey });
    expect(deps.blob.files.size).toBe(0);
  });

  it("a guest copy can be claimed into an album with its delete key", async () => {
    const guest = await createStrip(deps, jpeg(), { owner: null, caption: "" });
    await expect(claimStrip(deps, guest.record.id, "user_1", "nope")).rejects.toBeInstanceOf(HttpError);
    const claimed = await claimStrip(deps, guest.record.id, "user_1", guest.deleteKey);
    expect(claimed.owner).toBe("user_1");
    expect(claimed.expiresAt).toBeNull();
    clock += 3 * 24 * 3600 * 1000;
    expect(await getStrip(deps, guest.record.id)).not.toBeNull();
  });

  it("rejects non-JPEG uploads", async () => {
    await expect(createStrip(deps, new Uint8Array([1, 2, 3, 4]), { owner: null, caption: "" })).rejects.toBeInstanceOf(HttpError);
  });
});

describe("feedback", () => {
  const original = process.env.RESEND_API_KEY;
  afterEach(() => {
    process.env.RESEND_API_KEY = original;
  });

  it("is always stored, even when email isn't configured", async () => {
    delete process.env.RESEND_API_KEY;
    const r = await recordFeedback(deps.kv, { rating: 4, message: "love it", email: null, page: "/booth", createdAt: 1 });
    expect(r.emailed).toBe(false);
    expect((await recentFeedback(deps.kv)).map((f) => f.message)).toEqual(["love it"]);
  });

  it("formats a readable email with stars", () => {
    const e = feedbackEmail({ rating: 3, message: "ok", email: "a@b.co", page: "/", createdAt: 0 });
    expect(e.subject).toContain("★★★☆☆");
    expect(e.text).toContain("Reply to: a@b.co");
    expect(e.text).toContain("ok");
  });
});
