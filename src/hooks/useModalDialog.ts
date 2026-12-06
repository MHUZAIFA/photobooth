"use client";

import { useEffect, useRef } from "react";

/** Keeps a native <dialog> in step with React state, opening it as a modal (focus trap, Esc, top layer). */
export function useModalDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return ref;
}
