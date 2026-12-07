/**
 * Public site facts used for SEO (canonical URLs, sitemap, social previews,
 * structured data). NEXT_PUBLIC_SITE_URL can override the domain, e.g. for a
 * staging deployment.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.grofoodsplc.com").replace(/\/$/, "");

export const SITE_NAME = "Gro Bulla";
export const COMPANY_NAME = "Gro Foods PLC";

export const SITE_TITLE = "Gro Bulla | Traditional Ethiopian Superfood for Happy Kids";
export const SITE_DESCRIPTION =
  "Discover the power of nutrient-fortified Bulla from Southern Ethiopia. All-natural, easy to digest, and packed with energy for your little ones.";
