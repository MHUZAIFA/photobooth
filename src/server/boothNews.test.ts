import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_TEXT } from "@/lib/text";
import type { StripSettings } from "@/lib/api-types";
import { MemoryBlobStore } from "./blob";
import { announceJoined, announceProgress, sharePro } from "./boothNews";
import { HttpError } from "./http";
import { MemoryKV } from "./kv";
import { ensureLicense, licenseForUser, linkLicenseToUser, shareLicense } from "./license";
import type { Message } from "./notify";
import { createSession, markPro, putSlotPhoto, requireSession, type Deps } from "./sessions";
import { isPushServiceUrl } from "./validation";

const settings: StripSettings = { frameId: "milk", filter: "none", caption: "", showDate: true, text: DEFAULT_TEXT, labels: [] };
const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const on = (userId: string | null) => ({ userId, accountsOn: true });

let deps: Deps & { kv: MemoryKV };
let sent: { to: (string | undefined)[]; msg: Message }[];
const send = async (to: (string | undefined)[], msg: Message) => {
  sent.push({ to, msg });
};

beforeEach(() => {
  deps = { kv: new MemoryKV(), blob: new MemoryBlobStore() };
  sent = [];
});

const status = async (p: Promise<unknown>) => p.then(() => 0).catch((e: HttpError) => e.status);

async function booth() {
  const created = await createSession(deps, { layoutId: "side-by-side", settings }, false, on("alice"));
  const a = await requireSession(deps, created.id, created.creatorToken, on("alice"));
  const b = await requireSession(deps, created.id, created.guestToken, on("bob"));
  return { created, a, b };
}

describe("accounts in shared booths", () => {
  it("need a signed-in creator", async () => {
    expect(await status(createSession(deps, { layoutId: "side-by-side", settings }, false, on(null)))).toBe(401);
  });

  it("ask the guest to sign in, then tie the link to that one account", async () => {
    const created = await createSession(deps, { layoutId: "side-by-side", settings }, false, on("alice"));
    expect(await status(requireSession(deps, created.id, created.guestToken, on(null)))).toBe(401);
    const b = await requireSession(deps, created.id, created.guestToken, on("bob"));
    expect(b.joined).toBe(true);
    expect((await requireSession(deps, created.id, created.guestToken, on("bob"))).joined).toBeUndefined();
    expect(await status(requireSession(deps, created.id, created.guestToken, on("carol")))).toBe(403);
  });

  it("won't let the creator take the guest's half", async () => {
    const created = await createSession(deps, { layoutId: "side-by-side", settings }, false, on("alice"));
    expect(await status(requireSession(deps, created.id, created.guestToken, on("alice")))).toBe(409);
  });

  it("open for either account without a link key", async () => {
    const { created } = await booth();
    expect((await requireSession(deps, created.id, null, on("alice"))).role).toBe("a");
    expect((await requireSession(deps, created.id, null, on("bob"))).role).toBe("b");
    expect(await status(requireSession(deps, created.id, null, on("carol")))).toBe(404);
  });
});

describe("booth news", () => {
  it("tells the creator when the guest joins, once", async () => {
    const created = await createSession(deps, { layoutId: "side-by-side", settings }, false, on("alice"));
    const b = await requireSession(deps, created.id, created.guestToken, on("bob"));
    await announceJoined(deps, b, send);
    await announceJoined(deps, b, send);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual(["alice"]);
  });

  it("tells the other person when a half is done, then both when the strip is ready", async () => {
    const created = await createSession(deps, { layoutId: "duo-strip", settings }, false, on("alice"));
    const a = await requireSession(deps, created.id, created.creatorToken, on("alice"));
    const b = await requireSession(deps, created.id, created.guestToken, on("bob"));
    await putSlotPhoto(deps, b, 1, jpeg());
    await announceProgress(deps, created.id, "b", send);
    await announceProgress(deps, created.id, "b", send);
    expect(sent.map((s) => [s.to, s.msg.title])).toEqual([[["alice"], "Your person added their photos"]]);

    await putSlotPhoto(deps, a, 0, jpeg());
    await announceProgress(deps, created.id, "a", send);
    await announceProgress(deps, created.id, "a", send);
    expect(sent).toHaveLength(2);
    expect(sent[1].to).toEqual(["alice", "bob"]);
    expect(sent[1].msg.path).toBe(`/s/${created.id}?step=finish`);
  });
});

describe("sharing Pro", () => {
  async function pro(userId: string, checkout: string) {
    const lic = await ensureLicense(deps.kv, checkout, null);
    await linkLicenseToUser(deps.kv, userId, lic.code);
    return lic;
  }

  it("gives the other person Pro, and hides the code from them", async () => {
    await pro("alice", "cs_1");
    const { created, a } = await booth();
    await markPro(deps, a);
    await sharePro(deps, await requireSession(deps, created.id, null, on("bob")), send);
    const gift = await licenseForUser(deps.kv, "bob");
    expect(gift?.gifted).toBe(true);
    expect(sent.map((s) => s.to)).toEqual([["bob"]]);
  });

  it("works for only one other account per purchase", async () => {
    const lic = await pro("alice", "cs_1");
    expect(await shareLicense(deps.kv, lic.code, "bob")).toBe("gifted");
    expect(await shareLicense(deps.kv, lic.code, "bob")).toBe("same");
    expect(await shareLicense(deps.kv, lic.code, "carol")).toBe("used");
    expect(await licenseForUser(deps.kv, "carol")).toBeNull();
  });

  it("can't be passed on by someone who was given it", async () => {
    const lic = await pro("alice", "cs_1");
    await shareLicense(deps.kv, lic.code, "bob");
    const created = await createSession(deps, { layoutId: "side-by-side", settings }, true, on("bob"));
    const a = await requireSession(deps, created.id, created.creatorToken, on("bob"));
    await markPro(deps, a);
    const b = await requireSession(deps, created.id, created.guestToken, on("carol"));
    await sharePro(deps, b, send);
    expect(await licenseForUser(deps.kv, "carol")).toBeNull();
    expect(sent).toHaveLength(0);
  });

  it("stops when the purchase is refunded", async () => {
    const lic = await pro("alice", "cs_1");
    await shareLicense(deps.kv, lic.code, "bob");
    await deps.kv.set(`sbs:lic:code:${lic.code}`, JSON.stringify({ ...lic, status: "revoked" }));
    expect(await licenseForUser(deps.kv, "bob")).toBeNull();
  });
});

describe("push endpoints", () => {
  it("only accept the browser push services", () => {
    expect(isPushServiceUrl("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushServiceUrl("https://web.push.apple.com/QAbc")).toBe(true);
    expect(isPushServiceUrl("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isPushServiceUrl("https://evil.example/fcm.googleapis.com")).toBe(false);
    expect(isPushServiceUrl("http://fcm.googleapis.com/x")).toBe(false);
    expect(isPushServiceUrl("https://fcm.googleapis.com:8443/x")).toBe(false);
    expect(isPushServiceUrl("https://169.254.169.254/latest")).toBe(false);
  });
});
