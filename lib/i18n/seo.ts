import type { Metadata } from "next";
import { defaultLocale, localizedPath, locales, ogLocales, type Locale } from "./config";

/**
 * Canonical + hreflang alternates for a page path ("/" or "/order"), so search
 * engines know the English and Amharic URLs are translations of each other.
 */
export function localeAlternates(locale: Locale, path: string): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[l] = localizedPath(l, path);
  languages["x-default"] = localizedPath(defaultLocale, path);
  return { canonical: localizedPath(locale, path), languages };
}

/**
 * Full Open Graph + Twitter tags for a page. A page's openGraph replaces the
 * layout's entirely (no deep merge), so every page restates all of it here.
 */
export function socialMetadata(
  locale: Locale,
  path: string,
  title: string,
  description: string,
  imageAlt: string,
): Pick<Metadata, "openGraph" | "twitter"> {
  const image = { url: "/opengraph-image", width: 1200, height: 630, alt: imageAlt };
  return {
    openGraph: {
      type: "website",
      siteName: "Gro Bulla",
      title,
      description,
      url: localizedPath(locale, path),
      locale: ogLocales[locale],
      alternateLocale: locales.filter((l) => l !== locale).map((l) => ogLocales[l]),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
