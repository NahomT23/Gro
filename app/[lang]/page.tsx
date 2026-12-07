import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Hero from "@/components/Hero";
import Navbar from "@/components/Navbar";
import BullaStory from "@/components/BullaStory";
import NutrientGrid from "@/components/NutrientGrid";
import CTASection from "@/components/CTASection";
import JsonLd from "@/components/JsonLd";
import { COMPANY_NAME, SITE_NAME, SITE_URL } from "@/lib/site";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localeAlternates, socialMetadata } from "@/lib/i18n/seo";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).meta;
  return {
    alternates: localeAlternates(lang, "/"),
    ...socialMetadata(lang, "/", t.siteTitle, t.siteDescription, t.siteTitle),
  };
}

// Organization + WebSite structured data. Contact details are left out until
// the real phone/email replace the placeholders in the footer.
function structuredData(locale: Locale) {
  const t = getDictionary(locale).meta;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: COMPANY_NAME,
      alternateName: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/apple-icon.png`,
      description: t.siteDescription,
      address: { "@type": "PostalAddress", addressLocality: "Addis Ababa", addressCountry: "ET" },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}${localizedPath(locale, "/")}#website`,
      name: SITE_NAME,
      url: `${SITE_URL}${localizedPath(locale, "/")}`,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: locale,
      keywords: "bulla, bula, ቡላ, enset, እንሰት, Ethiopian kids food",
    },
  ];
}

export default async function Home({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <main className="min-h-screen">
      <JsonLd data={structuredData(lang)} />
      <Navbar />
      <Hero />
      <BullaStory />
      <NutrientGrid />
      <CTASection />
    </main>
  );
}
