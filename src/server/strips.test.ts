import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MemoryBlobStore } from "./blob";
import { feedbackEmail, recentFeedback, recordFeedback } from "./feedback";
import { HttpError } from "./http";
import { MemoryKV } from "./kv";
import type { StripSettings } from "@/lib/api-types";
import { DEFAULT_TEXT } from "@/lib/text";
import { getLayout, slotsForRole } from "@/lib/layouts";
import { createSession, isBoothCreator, putSlotPhoto, requireSession, type Deps } from "./sessions";
import { ensureLicense, licenseForUser, linkLicenseToUser, shareLicense, unlinkUser } from "./license";
import { albumSize, claimStrip, createStrip, deleteAlbum, deleteStrip, forgetLostStrip, getStrip, GUEST_STRIP_TTL_SECONDS, listAlbum } from "./strips";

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

describe("album limit", () => {
  const fill = async (owner: string, n: number, isPro = false) => {
    for (let i = 0; i < n; i++) {
      clock += 1000;
      await createStrip(deps, jpeg(), { owner, caption: String(i), isPro });
    }
  };

  it("a free album keeps 3 strips; the 4th is a 24-hour copy so its link still works", async () => {
    await fill("user_1", 3);
    const fourth = await createStrip(deps, jpeg(), { owner: "user_1", caption: "4" });
    expect(fourth.albumFull).toBe(true);
    expect(fourth.record.owner).toBeNull();
    expect(fourth.record.expiresAt).not.toBeNull();
    expect(fourth.deleteKey).toBeTruthy();
    expect(await listAlbum(deps, "user_1")).toHaveLength(3);
  });

  it("deleting one makes room again", async () => {
    await fill("user_1", 3);
    const [first] = await listAlbum(deps, "user_1");
    await deleteStrip(deps, first.id, { userId: "user_1", deleteKey: null });
    expect((await createStrip(deps, jpeg(), { owner: "user_1", caption: "again" })).albumFull).toBe(false);
  });

  it("re-uploading the same strip after an edit replaces it, so it's still one album entry", async () => {
    let last = await createStrip(deps, jpeg(), { owner: "user_1", caption: "v1" });
    for (const caption of ["v2", "v3", "v4", "v5"]) {
      last = await createStrip(deps, jpeg(), { owner: "user_1", caption, replaces: { id: last.record.id, deleteKey: null } });
      expect(last.albumFull).toBe(false);
    }
    expect((await listAlbum(deps, "user_1")).map((s) => s.caption)).toEqual(["v5"]);
    expect(deps.blob.files.size).toBe(1);
  });

  it("an edit keeps the strip's id, so its link and printed QR code keep working", async () => {
    const first = await createStrip(deps, jpeg(), { owner: "user_1", caption: "v1" });
    const edit = await createStrip(deps, jpeg(), { owner: "user_1", caption: "v2", replaces: { id: first.record.id, deleteKey: null } });
    expect(edit.record.id).toBe(first.record.id);
    expect(edit.record.createdAt).toBe(first.record.createdAt);
    expect((await getStrip(deps, first.record.id))?.caption).toBe("v2");
    expect(deps.blob.files.has(first.record.pathname)).toBe(false);
    expect(deps.blob.files.has(edit.record.pathname)).toBe(true);

    const guest = await createStrip(deps, jpeg(), { owner: null, caption: "g1" });
    clock += 3600_000;
    const guestEdit = await createStrip(deps, jpeg(), { owner: null, caption: "g2", replaces: { id: guest.record.id, deleteKey: guest.deleteKey } });
    expect(guestEdit.record.id).toBe(guest.record.id);
    expect(guestEdit.deleteKey).toBe(guest.deleteKey);
    expect(guestEdit.record.expiresAt).toBe(guest.record.expiresAt);
    await deleteStrip(deps, guest.record.id, { userId: null, deleteKey: guest.deleteKey });
    expect(await getStrip(deps, guest.record.id)).toBeNull();
  });

  it("replacing works in a full album, and can't touch someone else's strip", async () => {
    await fill("user_1", 2);
    const third = await createStrip(deps, jpeg(), { owner: "user_1", caption: "3" });
    const edited = await createStrip(deps, jpeg(), { owner: "user_1", caption: "3b", replaces: { id: third.record.id, deleteKey: null } });
    expect(edited.albumFull).toBe(false);
    expect(await listAlbum(deps, "user_1")).toHaveLength(3);
    const theirs = await createStrip(deps, jpeg(), { owner: "user_2", caption: "mine" });
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "x", replaces: { id: theirs.record.id, deleteKey: null } });
    expect(await getStrip(deps, theirs.record.id)).not.toBeNull();
  });

  it("the same photos saved again later (after a reload) replace the earlier strip; new photos add one", async () => {
    const photosA = "a".repeat(64);
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "first", source: photosA });
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "new frame", source: photosA });
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "new caption", source: photosA });
    expect((await listAlbum(deps, "user_1")).map((s) => s.caption)).toEqual(["new caption"]);
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "other photos", source: "b".repeat(64) });
    expect(await listAlbum(deps, "user_1")).toHaveLength(2);
    await createStrip(deps, jpeg(), { owner: "user_2", caption: "same photos, other person", source: photosA });
    expect(await listAlbum(deps, "user_1")).toHaveLength(2);
    expect(await listAlbum(deps, "user_2")).toHaveLength(1);
  });

  it("a strip whose image is lost stops counting once it's noticed", async () => {
    await fill("user_1", 3);
    const [lost] = await listAlbum(deps, "user_1");
    const record = (await getStrip(deps, lost.id))!;
    await forgetLostStrip(deps, record);
    expect(await listAlbum(deps, "user_1")).toHaveLength(2);
    expect((await createStrip(deps, jpeg(), { owner: "user_1", caption: "new" })).albumFull).toBe(false);
  });

  it("Pro albums have no limit", async () => {
    await fill("user_pro", 5, true);
    expect(await listAlbum(deps, "user_pro")).toHaveLength(5);
  });

  it("a full free album can't claim a guest copy", async () => {
    await fill("user_1", 3);
    const guest = await createStrip(deps, jpeg(), { owner: null, caption: "g" });
    await expect(claimStrip(deps, guest.record.id, "user_1", guest.deleteKey)).rejects.toMatchObject({ status: 403 });
    await expect(claimStrip(deps, guest.record.id, "user_1", guest.deleteKey, true)).resolves.toMatchObject({ owner: "user_1" });
  });
});

describe("delete my data", () => {
  it("removes every album strip and its image, and leaves other people's strips alone", async () => {
    const source = "c".repeat(64);
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "a", source });
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "b" });
    const guest = await createStrip(deps, jpeg(), { owner: null, caption: "guest" });
    const theirs = await createStrip(deps, jpeg(), { owner: "user_2", caption: "theirs" });
    expect(await albumSize(deps, "user_1")).toBe(2);

    expect(await deleteAlbum(deps, "user_1")).toBe(2);
    expect(await listAlbum(deps, "user_1")).toEqual([]);
    expect(await albumSize(deps, "user_1")).toBe(0);
    expect([...deps.blob.files.keys()].sort()).toEqual([guest.record.pathname, theirs.record.pathname].sort());
    expect(await deps.kv.hget("sbs:album-src:user_1", source)).toBeNull();
    expect(await getStrip(deps, theirs.record.id)).not.toBeNull();
    expect(await deleteAlbum(deps, "user_1")).toBe(0);
  });

  it("unlinks Pro from the account, keeps the licence, and keeps a shared licence used up", async () => {
    const own = await ensureLicense(deps.kv, "cs_1", "pi_1");
    await linkLicenseToUser(deps.kv, "user_1", own.code);
    await unlinkUser(deps.kv, "user_1");
    expect(await licenseForUser(deps.kv, "user_1")).toBeNull();
    expect((await ensureLicense(deps.kv, "cs_1", "pi_1")).code).toBe(own.code);

    const bought = await ensureLicense(deps.kv, "cs_2", "pi_2");
    expect(await shareLicense(deps.kv, bought.code, "user_3")).toBe("gifted");
    await unlinkUser(deps.kv, "user_3");
    expect(await licenseForUser(deps.kv, "user_3")).toBeNull();
    expect(await shareLicense(deps.kv, bought.code, "user_4")).toBe("used");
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

describe("album strips from a shared booth", () => {
  const settings: StripSettings = { frameId: "milk", filter: "none", caption: "", showDate: true, text: DEFAULT_TEXT, labels: [] };
  const on = (userId: string) => ({ userId, accountsOn: true });

  it("offer the invite link until the other person adds their photos", async () => {
    const created = await createSession(deps, { layoutId: "side-by-side", settings }, false, on("user_a"));
    const { record } = await createStrip(deps, jpeg(), { owner: "user_a", caption: "", boothId: created.id });
    expect((await listAlbum(deps, "user_a"))[0]).toMatchObject({ id: record.id, booth: created.id });

    const b = await requireSession(deps, created.id, created.guestToken, on("user_b"));
    for (const i of slotsForRole(getLayout("side-by-side"), "b")) await putSlotPhoto(deps, b, i, jpeg());
    expect((await listAlbum(deps, "user_a"))[0].booth).toBeUndefined();
  });

  it("only tie a strip to a booth its creator started", async () => {
    const created = await createSession(deps, { layoutId: "side-by-side", settings }, false, on("user_a"));
    expect(await isBoothCreator(deps, created.id, "user_a")).toBe(true);
    expect(await isBoothCreator(deps, created.id, "user_b")).toBe(false);
  });
});
