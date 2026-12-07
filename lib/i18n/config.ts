/**
 * Locale settings shared by server, client and the proxy (keep this file
 * free of server-only imports).
 *
 * URLs: English is the default and has no prefix (/ , /order); Amharic lives
 * under /am (/am, /am/order). The proxy rewrites unprefixed paths to /en
 * internally and redirects /en/... to the unprefixed URL.
 */

export const locales = ["en", "am"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

/** Cookie that remembers the visitor's language choice. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const localeNames: Record<Locale, string> = { en: "English", am: "አማርኛ" };
export const ogLocales: Record<Locale, string> = { en: "en_US", am: "am_ET" };

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

/**
 * Builds a link for a locale: localizedPath("am", "/order") -> "/am/order",
 * localizedPath("am", "/#story") -> "/am#story", localizedPath("en", "/order") -> "/order".
 */
export function localizedPath(locale: Locale, path: string): string {
  if (locale === defaultLocale) return path;
  const hashIndex = path.indexOf("#");
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const prefixed = base === "/" || base === "" ? `/${locale}` : `/${locale}${base}`;
  return `${prefixed}${hash}`;
}

/** Strips a locale prefix: "/am/order" -> "/order", "/am" -> "/". */
export function stripLocale(pathname: string): string {
  for (const l of locales) {
    if (pathname === `/${l}`) return "/";
    if (pathname.startsWith(`/${l}/`)) return pathname.slice(l.length + 1);
  }
  return pathname;
}

/** Fills {placeholders} in a translated string. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? `{${key}}`));
}

export function formatMoney(etb: string | number, locale: Locale): string {
  const n = typeof etb === "number" ? etb : Number.parseFloat(etb);
  const amount = n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return locale === "am" ? `${amount} ብር` : `ETB ${amount}`;
}
