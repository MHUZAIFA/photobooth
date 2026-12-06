"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ProStatus } from "@/lib/api-types";
import { proApi } from "@/lib/client/api";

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
      setStatus(await proApi.status());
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
      setToasts((t) => [...t.filter((x) => x.text !== text).slice(-(MAX_TOASTS - 1)), { id, text, tone }]);
      setTimeout(() => dismiss(id), TOAST_MS[tone]);
    },
    [dismiss],
  );

  useConnectivityToasts(toast);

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
        {children}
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
