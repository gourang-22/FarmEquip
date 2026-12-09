"use client";
import { createContext, useContext } from "react";
import type { OwnerData } from "@/lib/owner/model";
import type { Locale, Messages } from "@/i18n";
export const OwnerContext = createContext<{
  w: OwnerData;
  demo: boolean;
  locale: Locale;
  t: Messages;
  busy: boolean;
  change: (
    action: string,
    p: Record<string, unknown>,
    message?: string,
  ) => Promise<{ id?: string; error?: string }>;
} | null>(null);
export function useOwner() {
  const c = useContext(OwnerContext);
  if (!c) throw Error("Owner workspace required");
  return c;
}
