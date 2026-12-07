"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Languages } from "lucide-react";
import { LOCALE_COOKIE, localeNames, localizedPath, locales, stripLocale } from "@/lib/i18n/config";
import { useI18n } from "./I18nProvider";

/** Links to the same page in the other language and remembers the choice. */
export default function LanguageSwitcher({ className = "", onSwitch }: { className?: string; onSwitch?: () => void }) {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const basePath = stripLocale(pathname || "/");
  const query = searchParams?.toString();

  return (
    <div className={`inline-flex items-center gap-1 rounded-full border border-border bg-white/70 p-1 ${className}`} role="group" aria-label={t.nav.switchTo}>
      <Languages className="w-4 h-4 mx-1.5 text-foreground/50" aria-hidden />
      {locales.map((l) => {
        const active = l === locale;
        return (
          <Link
            key={l}
            href={`${localizedPath(l, basePath)}${query ? `?${query}` : ""}`}
            hrefLang={l}
            lang={l}
            aria-current={active ? "true" : undefined}
            onClick={() => {
              document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
              onSwitch?.();
            }}
            className={`px-3 py-1 rounded-full text-sm font-semibold transition-colors ${
              active ? "bg-accent text-accent-foreground" : "text-foreground/70 hover:text-foreground"
            }`}
          >
            {localeNames[l]}
          </Link>
        );
      })}
    </div>
  );
}
