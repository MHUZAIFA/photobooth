import { describe, expect, it, vi } from "vitest";
import type { Redis } from "@upstash/redis";

vi.mock("server-only", () => ({}));

const { UpstashKV } = await import("./kv");

function kvWith(hgetall: unknown) {
  return new UpstashKV({ hgetall: async () => hgetall } as unknown as Redis);
}

describe("UpstashKV.hgetall", () => {
  it("turns the raw field/value list into an object", async () => {
    expect(await kvWith(["meta", '{"a":1}', "slot:0", "x"]).hgetall("k")).toEqual({ meta: '{"a":1}', "slot:0": "x" });
  });

  it("passes an object through", async () => {
    expect(await kvWith({ meta: "m" }).hgetall("k")).toEqual({ meta: "m" });
  });

  it("returns null for a missing or empty hash", async () => {
    expect(await kvWith(null).hgetall("k")).toBeNull();
    expect(await kvWith([]).hgetall("k")).toBeNull();
    expect(await kvWith({}).hgetall("k")).toBeNull();
  });
});
