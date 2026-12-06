"use client";

import { useCallback } from "react";
import { useToast } from "@/components/Providers";

export function useCopy() {
  const toast = useToast();
  return useCallback(
    async (text: string, success: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast(success);
      } catch {
        toast("Couldn't copy. Select the text and copy it by hand.", "error");
      }
    },
    [toast],
  );
}
