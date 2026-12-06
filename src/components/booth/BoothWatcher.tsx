"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { SessionView } from "@/lib/api-types";
import { sessionApi } from "@/lib/client/api";
import { celebrate, haptic } from "@/lib/client/feel";
import { addNote, systemNotify } from "@/lib/client/notifications";
import { refreshPush } from "@/lib/client/push";
import { ApiError } from "@/lib/client/request";
import { getLayout, slotsForRole, type Role } from "@/lib/layouts";
import { useAccount } from "../Account";
import { useToast } from "../Providers";
import { forgetBooth, listBooths, saveBooth, type StoredBooth } from "./boothStore";

const EVERY_MS = 20_000;

export const readyLink = (id: string) => `/s/${id}?step=finish`;

export function progressOf(view: SessionView, role: Role) {
  const layout = getLayout(view.layoutId);
  const filled = (r: Role) => slotsForRole(layout, r).every((i) => view.slots.find((s) => s.index === i)?.version);
  const mineDone = filled(role);
  const theirsDone = filled(role === "a" ? "b" : "a");
  return { mineDone, theirsDone, ready: mineDone && theirsDone };
}

/** Checks every shared booth on this device and announces when the other person finishes, or the strip is ready. */
export function BoothWatcher() {
  const toast = useToast();
  const pathname = usePathname();
  const account = useAccount();
  const blocked = account.enabled && (!account.loaded || !account.signedIn);

  useEffect(() => {
    if (account.enabled && account.signedIn) void refreshPush();
  }, [account.enabled, account.signedIn]);

  useEffect(() => {
    if (blocked) return;
    let stopped = false;

    async function check(id: string, booth: StoredBooth) {
      let view: SessionView;
      try {
        view = await sessionApi.get(id, booth.token);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) forgetBooth(id);
        return;
      }
      if (stopped) return;
      const now = progressOf(view, booth.role);
      const first = booth.theirsDone === undefined;
      saveBooth(id, { ...booth, theirsDone: now.theirsDone, ready: now.ready });
      if (first) return;

      const href = readyLink(id);
      if (now.ready && !booth.ready) {
        const title = "Your strip is ready";
        const body = "You both added your photos. Open it to download your strip.";
        if (addNote({ id: `${id}:ready`, kind: "strip-ready", title, body, href })) {
          toast(`${title}! ${body}`, "success");
          systemNotify(title, body, href);
          if (!document.hidden) void celebrate(null, "big");
        }
        return;
      }
      if (now.theirsDone && !booth.theirsDone) {
        const title = booth.role === "a" ? "Your person added their photos" : "Your person finished their half";
        const body = "Add yours to finish the strip.";
        if (addNote({ id: `${id}:theirs`, kind: "partner-done", title, body, href: `/s/${id}?step=photos` })) {
          toast(`${title}. ${body}`);
          haptic("success");
          systemNotify(title, body, `/s/${id}?step=photos`);
        }
      }
    }

    function sweep() {
      for (const { id, booth } of listBooths()) void check(id, booth);
    }

    sweep();
    const timer = setInterval(sweep, EVERY_MS);
    document.addEventListener("visibilitychange", sweep);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sweep);
    };
  }, [toast, pathname, blocked]);

  return null;
}
