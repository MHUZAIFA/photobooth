import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_TEXT } from "@/lib/text";
import { MemoryBlobStore } from "./blob";
import {
  consentFromSession,
  declineFromSession,
  getEntry,
  listApproved,
  listPending,
  manageRole,
  removeEntry,
  requireManaged,
  review,
  submitFromSession,
  submitTogether,
} from "./gallery";
import { HttpError } from "./http";
import { MemoryKV } from "./kv";
import { createSession, requireSession, type Deps } from "./sessions";

const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 9, 9]);
let deps: Deps & { blob: MemoryBlobStore };

beforeEach(() => {
  deps = { kv: new MemoryKV(), blob: new MemoryBlobStore() };
});

async function sharedBooth() {
  const c = await createSession(deps, { layoutId: "side-by-side", settings: { frameId: "milk", filter: "none", caption: "us", showDate: false, text: DEFAULT_TEXT, labels: [] } }, false);
  return {
    a: () => requireSession(deps, c.id, c.creatorToken),
    b: () => requireSession(deps, c.id, c.guestToken),
  };
}

describe("gallery: one device", () => {
  it("goes straight to moderation, never public before approval", async () => {
    const r = await submitTogether(deps, jpeg(), "hello");
    expect(r.status).toBe("pending");
    expect((await listApproved(deps, 0, 10)).items).toHaveLength(0);
    expect((await listPending(deps)).map((e) => e.id)).toEqual([r.entryId]);
  });

  it("approval publishes it and removes the auto-delete timer", async () => {
    const r = await submitTogether(deps, jpeg(), "hello");
    await review(deps, r.entryId, "approve");
    const page = await listApproved(deps, 0, 10);
    expect(page.items.map((i) => i.id)).toEqual([r.entryId]);
    expect(deps.blob.files.get(`gallery/${r.entryId}.jpg`)?.ttlDays).toBeNull();
  });

  it("rejection deletes the photo outright", async () => {
    const r = await submitTogether(deps, jpeg(), "hello");
    await review(deps, r.entryId, "reject");
    expect(await getEntry(deps, r.entryId)).toBeNull();
    expect(deps.blob.files.size).toBe(0);
  });

  it("withdrawal with the manage token deletes everything; a wrong token can't", async () => {
    const r = await submitTogether(deps, jpeg(), "hello");
    await review(deps, r.entryId, "approve");
    await expect(requireManaged(deps, r.entryId, "nope")).rejects.toBeInstanceOf(HttpError);
    const entry = await requireManaged(deps, r.entryId, r.manageToken);
    await removeEntry(deps, entry);
    expect((await listApproved(deps, 0, 10)).items).toHaveLength(0);
    expect(deps.blob.files.size).toBe(0);
  });
});

describe("gallery: two people", () => {
  it("waits for both people before moderation", async () => {
    const booth = await sharedBooth();
    const first = await submitFromSession(deps, await booth.a(), jpeg());
    expect(first.status).toBe("awaiting");
    expect(await listPending(deps)).toHaveLength(0);

    const second = await consentFromSession(deps, await booth.b());
    expect(second.status).toBe("pending");
    expect(await listPending(deps)).toHaveLength(1);

    const entry = (await getEntry(deps, first.entryId))!;
    expect(manageRole(entry, first.manageToken)).toBe("a");
    expect(manageRole(entry, second.manageToken)).toBe("b");
  });

  it("either person saying no deletes the strip", async () => {
    const booth = await sharedBooth();
    const first = await submitFromSession(deps, await booth.a(), jpeg());
    await declineFromSession(deps, await booth.b());
    expect(await getEntry(deps, first.entryId)).toBeNull();
    expect(deps.blob.files.size).toBe(0);
  });

  it("can't be submitted twice from the same booth", async () => {
    const booth = await sharedBooth();
    await submitFromSession(deps, await booth.a(), jpeg());
    await expect(submitFromSession(deps, await booth.b(), jpeg())).rejects.toBeInstanceOf(HttpError);
  });

  it("can't be approved while still waiting on consent", async () => {
    const booth = await sharedBooth();
    const first = await submitFromSession(deps, await booth.a(), jpeg());
    await expect(review(deps, first.entryId, "approve")).rejects.toBeInstanceOf(HttpError);
  });
});
