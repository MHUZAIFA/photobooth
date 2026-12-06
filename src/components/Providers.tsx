"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ProStatus } from "@/lib/api-types";

/* ---------------- Pro status ---------------- */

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

/* ---------------- Toasts ---------------- */

interface Toast {
  id: number;
  text: string;
  tone: "info" | "error";
}

const ToastContext = createContext<(text: string, tone?: Toast["tone"]) => void>(() => undefined);

export function useToast() {
  return useContext(ToastContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<ProStatus>({ pro: false, code: null });
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/pro/status", { cache: "no-store" });
      if (res.ok) setStatus((await res.json()) as ProStatus);
    } catch {
      // Offline: treat as free until we can check.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    // Fetching on mount is the point here: Pro status lives in an httpOnly cookie only the server can read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const toast = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 3500);
  }, []);

  const toastRegion = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const region = toastRegion.current;
    if (!region || typeof region.showPopover !== "function") return;
    // Re-opening puts the toasts back on top of any dialog opened since; dialogs sit in the browser's top layer.
    if (region.matches(":popover-open")) region.hidePopover();
    region.showPopover();
  }, [toasts]);

  const proValue = useMemo(() => ({ ...status, loaded, refresh }), [status, loaded, refresh]);

  return (
    <ProContext.Provider value={proValue}>
      <ToastContext.Provider value={toast}>
        {children}
        <div ref={toastRegion} className="toast-region" role="status" aria-live="polite" popover="manual">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.tone === "error" ? "error" : ""}`}>
              {t.text}
            </div>
          ))}
        </div>
      </ToastContext.Provider>
    </ProContext.Provider>
  );
}
