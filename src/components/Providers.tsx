"use client";

import { domAnimation, LazyMotion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ProStatus } from "@/lib/api-types";
import { proApi } from "@/lib/client/api";
import { haptic } from "@/lib/client/feel";

interface ProContextValue extends ProStatus {
  loaded: boolean;
  refresh: () => Promise<void>;
}

const ProContext = createContext<ProContextValue>({
  pro: false,
  code: null,
  loaded: false,
  refresh: async () => undefined,
});

export function usePro() {
  return useContext(ProContext);
}

const PRO_HINT_KEY = "sbs-pro-hint";

function readProHint(): boolean | null {
  try {
    const v = localStorage.getItem(PRO_HINT_KEY);
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
}

function saveProHint(pro: boolean) {
  try {
    localStorage.setItem(PRO_HINT_KEY, pro ? "1" : "0");
  } catch {}
}

/** Whether this browser had Pro last time, so loading placeholders can match the page that is most likely coming. */
export function useProHint(): boolean | null {
  return useSyncExternalStore(
    () => () => undefined,
    readProHint,
    () => null,
  );
}

type ToastTone = "info" | "success" | "error";

interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

const TOAST_MS: Record<ToastTone, number> = { info: 3500, success: 3000, error: 6000 };
const MAX_TOASTS = 3;

const ToastContext = createContext<(text: string, tone?: ToastTone) => void>(() => undefined);

export function useToast() {
  return useContext(ToastContext);
}

function useConnectivityToasts(toast: (text: string, tone?: ToastTone) => void) {
  useEffect(() => {
    const offline = () => toast("You're offline. Photos stay on this device until you reconnect.", "error");
    const online = () => toast("Back online.", "success");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, [toast]);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<ProStatus>({ pro: false, code: null });
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const refresh = useCallback(async () => {
    try {
      const next = await proApi.status();
      setStatus(next);
      saveProHint(next.pro);
    } catch {
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    // Pro status lives in an httpOnly cookie only the server can read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback(
    (text: string, tone: ToastTone = "info") => {
      const id = nextId.current++;
      if (tone !== "info") haptic(tone);
      setToasts((t) => [...t.filter((x) => x.text !== text).slice(-(MAX_TOASTS - 1)), { id, text, tone }]);
      setTimeout(() => dismiss(id), TOAST_MS[tone]);
    },
    [dismiss],
  );

  useConnectivityToasts(toast);

  useEffect(() => {
    const onChange = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLInputElement && (t.type === "radio" || t.type === "checkbox") && !t.hasAttribute("switch")) haptic("select");
    };
    document.addEventListener("change", onChange);
    return () => document.removeEventListener("change", onChange);
  }, []);

  const toastRegion = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const region = toastRegion.current;
    if (!region || typeof region.showPopover !== "function") return;
    // Re-opening keeps toasts above any modal dialog opened since; both live in the browser's top layer.
    if (region.matches(":popover-open")) region.hidePopover();
    region.showPopover();
  }, [toasts]);

  const proValue = useMemo(() => ({ ...status, loaded, refresh }), [status, loaded, refresh]);

  return (
    <ProContext.Provider value={proValue}>
      <ToastContext.Provider value={toast}>
        <LazyMotion features={domAnimation} strict>
          {children}
        </LazyMotion>
        <div ref={toastRegion} className="toast-region" aria-live="polite" popover="manual">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.tone}`} role={t.tone === "error" ? "alert" : "status"}>
              <span>{t.text}</span>
              <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss">
                ×
              </button>
            </div>
          ))}
        </div>
      </ToastContext.Provider>
    </ProContext.Provider>
  );
}
