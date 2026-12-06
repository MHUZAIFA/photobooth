import { describe, expect, it } from "vitest";
import { MemoryKV } from "./kv";
import { FREE_POSE_GUIDES, poseGuideTriesUsed, spendPoseGuideTry } from "./poseGuide";

describe("pose guide free tries", () => {
  it("allows two tries per client, then refuses", async () => {
    const kv = new MemoryKV();
    expect(FREE_POSE_GUIDES).toBe(2);
    expect(await spendPoseGuideTry(kv, "ip-a")).toBe(1);
    expect(await spendPoseGuideTry(kv, "ip-a")).toBe(0);
    expect(await spendPoseGuideTry(kv, "ip-a")).toBeNull();
    expect(await poseGuideTriesUsed(kv, "ip-a")).toBe(3);
  });

  it("counts each client separately", async () => {
    const kv = new MemoryKV();
    await spendPoseGuideTry(kv, "ip-a");
    await spendPoseGuideTry(kv, "ip-a");
    expect(await spendPoseGuideTry(kv, "ip-b")).toBe(1);
  });
});
