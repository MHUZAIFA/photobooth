import { describe, expect, it } from "vitest";
import { isId, normalizeRestoreCode, randomId, restoreCode, toBase64Url } from "./ids";
import { looksLikeJpeg } from "./image";

describe("ids", () => {
  it("randomId is url-safe, the expected length, and unique", () => {
    const ids = new Set(Array.from({ length: 200 }, () => randomId()));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(isId(id)).toBe(true);
  });
  it("isId rejects anything else", () => {
    expect(isId("short")).toBe(false);
    expect(isId("../../../../etc/passwd!!")).toBe(false);
    expect(isId(42)).toBe(false);
    expect(isId("a".repeat(22))).toBe(true);
  });
  it("toBase64Url has no padding or unsafe characters", () => {
    expect(toBase64Url(new Uint8Array([251, 255, 254]))).toBe("-__-");
  });
});

describe("restore codes", () => {
  it("are formatted SBS-XXXX-XXXX-XXXX from an unambiguous alphabet", () => {
    for (let i = 0; i < 50; i++) {
      const code = restoreCode();
      expect(code).toMatch(/^SBS-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
      expect(normalizeRestoreCode(code)).toBe(code);
    }
  });
  it("forgive spacing, case and look-alike letters", () => {
    expect(normalizeRestoreCode(" sbs 7k2q m9xd 4tra ")).toBe("SBS-7K2Q-M9XD-4TRA");
    expect(normalizeRestoreCode("7K2QM9XD4TRA")).toBe("SBS-7K2Q-M9XD-4TRA");
    expect(normalizeRestoreCode("SBS-OOOO-IIII-LLLL")).toBe("SBS-0000-1111-1111");
  });
  it("reject garbage", () => {
    expect(normalizeRestoreCode("SBS-1234")).toBeNull();
    expect(normalizeRestoreCode("SBS-UUUU-UUUU-UUUU")).toBeNull();
    expect(normalizeRestoreCode("<script>")).toBeNull();
  });
});

describe("looksLikeJpeg", () => {
  it("checks the magic bytes", () => {
    expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(looksLikeJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(looksLikeJpeg(new Uint8Array([]))).toBe(false);
  });
});
