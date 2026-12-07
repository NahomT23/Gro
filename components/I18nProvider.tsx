"use client";

import { createContext, useContext, useMemo } from "react";
import { formatMoney, localizedPath, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/en";

interface I18nValue {
  locale: Locale;
  t: Dictionary;
  /** Locale-aware link: href("/order") -> "/am/order" on the Amharic site. */
  href: (path: string) => string;
  money: (etb: string | number) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dictionary; children: React.ReactNode }) {
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: dict,
      href: (path) => localizedPath(locale, path),
      money: (etb) => formatMoney(etb, locale),
    }),
    [locale, dict],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
