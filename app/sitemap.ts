import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { locales, localizedPath } from "@/lib/i18n/config";

const pages = [
  { path: "/", changeFrequency: "monthly" as const, priority: 1 },
  { path: "/order", changeFrequency: "weekly" as const, priority: 0.8 },
];

/** Every page in every language, each listing its translations (hreflang). */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const abs = (path: string) => (path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`);
  return pages.flatMap((page) =>
    locales.map((locale) => ({
      url: abs(localizedPath(locale, page.path)),
      lastModified: now,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
      alternates: {
        languages: Object.fromEntries(locales.map((l) => [l, abs(localizedPath(l, page.path))])),
      },
    })),
  );
}
