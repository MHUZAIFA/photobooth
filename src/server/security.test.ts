import { describe, expect, it } from "vitest";
import { safeEqual, sha256Hex, signPayload, tokenMatchesHash, verifyPayload } from "./crypto";
import { z } from "zod";
import { accessKey, assertSameOrigin, bearerToken, captionHeader, HttpError, readBytes } from "./http";
import { MemoryKV } from "./kv";
import {
  activeLicenseFromCookie,
  ensureLicense,
  getLicense,
  readLicenseCookie,
  revokeByPaymentIntent,
  signLicenseCookie,
} from "./license";
import { rateLimit } from "./ratelimit";

describe("crypto helpers", () => {
  it("safeEqual compares correctly", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
  it("tokenMatchesHash only matches the right token", () => {
    const hash = sha256Hex("secret");
    expect(tokenMatchesHash("secret", hash)).toBe(true);
    expect(tokenMatchesHash("Secret", hash)).toBe(false);
    expect(tokenMatchesHash(null, hash)).toBe(false);
    expect(tokenMatchesHash("secret", null)).toBe(false);
  });
  it("signed payloads detect tampering and expiry", () => {
    const token = signPayload({ code: "X" }, "k".repeat(40));
    expect(verifyPayload(token, "k".repeat(40))).toMatchObject({ code: "X" });
    expect(verifyPayload(token, "z".repeat(40))).toBeNull();
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ code: "Y" })).toString("base64url");
    expect(verifyPayload(`${forged}.${sig}`, "k".repeat(40))).toBeNull();
    expect(verifyPayload(`${body}.${sig}.extra`, "k".repeat(40))).toBeNull();
    expect(verifyPayload(signPayload({ exp: Date.now() - 1 }, "k".repeat(40)), "k".repeat(40))).toBeNull();
    expect(verifyPayload("garbage", "k".repeat(40))).toBeNull();
  });
});

describe("licences", () => {
  it("are created once per checkout, even when called twice", async () => {
    const kv = new MemoryKV();
    const [one, two] = await Promise.all([ensureLicense(kv, "cs_test_1", "pi_1"), ensureLicense(kv, "cs_test_1", "pi_1")]);
    expect(one.code).toBe(two.code);
    expect((await ensureLicense(kv, "cs_test_1", "pi_1")).code).toBe(one.code);
  });
  it("cookie round-trips and refunds revoke access", async () => {
    const kv = new MemoryKV();
    const lic = await ensureLicense(kv, "cs_test_2", "pi_2");
    const cookie = signLicenseCookie(lic.code);
    expect(readLicenseCookie(cookie)).toBe(lic.code);
    expect(await activeLicenseFromCookie(kv, cookie)).not.toBeNull();
    expect(await revokeByPaymentIntent(kv, "pi_2")).toBe(true);
    expect(await activeLicenseFromCookie(kv, cookie)).toBeNull();
    expect((await getLicense(kv, lic.code))?.status).toBe("revoked");
  });
  it("rejects forged cookies", async () => {
    const kv = new MemoryKV();
    expect(await activeLicenseFromCookie(kv, undefined)).toBeNull();
    expect(await activeLicenseFromCookie(kv, "eyJjb2RlIjoiU0JTLTAwMDAtMDAwMC0wMDAwIn0.fake")).toBeNull();
  });
});

describe("rate limiting", () => {
  it("allows up to the limit then blocks", async () => {
    const kv = new MemoryKV();
    const rule = { name: "t", limit: 3, windowSeconds: 60 };
    const results = [];
    for (let i = 0; i < 5; i++) results.push((await rateLimit(kv, rule, "ip")).ok);
    expect(results).toEqual([true, true, true, false, false]);
    expect((await rateLimit(kv, rule, "other-ip")).ok).toBe(true);
  });
});

describe("http helpers", () => {
  it("reads bearer tokens", () => {
    expect(bearerToken(new Request("http://x", { headers: { authorization: "Bearer abc" } }))).toBe("abc");
    expect(bearerToken(new Request("http://x", { headers: { authorization: "Basic abc" } }))).toBeNull();
    expect(bearerToken(new Request("http://x"))).toBeNull();
  });

  it("reads booth keys from their own header, never Authorization", () => {
    expect(accessKey(new Request("http://x", { headers: { "x-access-key": "abc" } }))).toBe("abc");
    expect(accessKey(new Request("http://x", { headers: { authorization: "Bearer abc" } }))).toBeNull();
    expect(accessKey(new Request("http://x", { headers: { "x-access-key": "" } }))).toBeNull();
  });

  it("refuses cross-site requests", () => {
    const ok = new Request("http://app.test/api", { method: "POST", headers: { origin: "http://app.test", host: "app.test" } });
    expect(() => assertSameOrigin(ok)).not.toThrow();
    const bad = new Request("http://app.test/api", { method: "POST", headers: { origin: "https://evil.test", host: "app.test" } });
    expect(() => assertSameOrigin(bad)).toThrow(HttpError);
  });
  it("falls back to Fetch Metadata when there is no Origin header", () => {
    const req = (site?: string) => new Request("http://app.test/api", { method: "POST", headers: site ? { "sec-fetch-site": site } : {} });
    expect(() => assertSameOrigin(req("same-origin"))).not.toThrow();
    expect(() => assertSameOrigin(req("none"))).not.toThrow();
    expect(() => assertSameOrigin(req())).not.toThrow();
    expect(() => assertSameOrigin(req("cross-site"))).toThrow(HttpError);
    expect(() => assertSameOrigin(req("same-site"))).toThrow(HttpError);
  });
  it("rejects bad captions with a 400 instead of crashing", () => {
    const schema = z.string().max(5);
    const req = (caption: string) => new Request("http://x", { headers: { "x-caption": caption } });
    expect(captionHeader(req(encodeURIComponent("hi you")), z.string())).toBe("hi you");
    expect(() => captionHeader(req("%E0%A4%A"), schema)).toThrow(HttpError);
    expect(() => captionHeader(req("toolong"), schema)).toThrow(expect.objectContaining({ status: 400 }));
  });
  it("caps request bodies even when Content-Length lies", async () => {
    const big = new Request("http://x", { method: "PUT", body: new Uint8Array(2048) });
    await expect(readBytes(big, 1024)).rejects.toBeInstanceOf(HttpError);
    const small = new Request("http://x", { method: "PUT", body: new Uint8Array(10) });
    await expect(readBytes(small, 1024)).resolves.toHaveLength(10);
  });
});
