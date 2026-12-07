import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { fontVariables } from "@/lib/fonts";
import { COMPANY_NAME, SITE_NAME, SITE_URL } from "@/lib/site";
import { isLocale, locales, ogLocales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { I18nProvider } from "@/components/I18nProvider";

// Root layout for the public site (English at /, Amharic at /am).
// The admin has its own root layout in app/admin/layout.tsx.

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).meta;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.siteTitle, template: `%s | ${SITE_NAME}` },
    description: t.siteDescription,
    applicationName: SITE_NAME,
    keywords: [
      "Gro Bulla",
      "bulla",
      "bula",
      "ቡላ",
      "bula Ethiopia",
      "bulla Ethiopia",
      "bula porridge",
      "bula for kids",
      "ቡላ ለልጆች",
      "enset",
      "እንሰት",
      "false banana",
      "Ethiopian baby food",
      "fortified porridge",
      "kids breakfast Ethiopia",
      "Southern Ethiopia",
    ],
    authors: [{ name: COMPANY_NAME }],
    publisher: COMPANY_NAME,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: t.siteTitle,
      description: t.siteDescription,
      locale: ogLocales[lang],
      alternateLocale: locales.filter((l) => l !== lang).map((l) => ogLocales[l]),
    },
    twitter: { card: "summary_large_image", title: t.siteTitle, description: t.siteDescription },
    robots: { index: true, follow: true },
  };
}

export default async function SiteLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: Promise<{ lang: string }> }>) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <html lang={lang}>
      <body className={`${fontVariables} font-sans antialiased`}>
        <I18nProvider locale={lang} dict={getDictionary(lang)}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
