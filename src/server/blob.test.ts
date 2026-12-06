import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DiskBlobStore, type BlobStore } from "./blob";

const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

async function readAll(stream: ReadableStream<Uint8Array>) {
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

describe("DiskBlobStore", () => {
  let dir: string;
  let store: BlobStore;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "sbs-blob-"));
    store = new DiskBlobStore(dir);
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it("keeps photos on disk, so a new store (a restarted server) still reads them", async () => {
    await store.put("strips/abc.jpg", bytes, { ttlDays: null });
    const again = await new DiskBlobStore(dir).read("strips/abc.jpg");
    expect(again?.size).toBe(bytes.length);
    expect(await readAll(again!.stream)).toEqual(bytes);
  });

  it("never overwrites, deletes, and lists by prefix", async () => {
    await store.put("strips/a.jpg", bytes, { ttlDays: 1 });
    await store.put("sessions/s/0.jpg", bytes, { ttlDays: 1 });
    await expect(store.put("strips/a.jpg", bytes, { ttlDays: 1 })).rejects.toThrow();
    expect(await store.listOlder("strips/", new Date(Date.now() + 60_000))).toEqual(["strips/a.jpg"]);
    await store.del(["strips/a.jpg"]);
    expect(await store.read("strips/a.jpg")).toBeNull();
  });

  it("refuses paths that would leave its folder", async () => {
    await expect(store.put("../escape.jpg", bytes, { ttlDays: null })).rejects.toThrow("Bad blob path");
  });
});
