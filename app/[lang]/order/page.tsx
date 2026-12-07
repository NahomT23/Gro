import type { Metadata } from "next";
import Image from "next/image";
import { Leaf, ShieldCheck, Truck } from "lucide-react";
import Navbar from "@/components/Navbar";
import CTASection from "@/components/CTASection";
import OrderForm, { type OrderFormProduct } from "@/components/OrderForm";
import { getActiveProducts, getDeliveryFee } from "@/server/orders";
import { enabledProviders, type PaymentProviderKey } from "@/lib/env";
import JsonLd from "@/components/JsonLd";
import { COMPANY_NAME, SITE_NAME, SITE_URL } from "@/lib/site";
import { notFound } from "next/navigation";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n/config";
import { getDictionary, type Dictionary } from "@/lib/i18n/dictionaries";
import { localeAlternates, socialMetadata } from "@/lib/i18n/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).meta;
  const fullTitle = `${t.orderTitle} | ${SITE_NAME}`;
  return {
    title: t.orderTitle,
    description: t.orderDescription,
    alternates: localeAlternates(lang, "/order"),
    ...socialMetadata(lang, "/order", fullTitle, t.orderDescription, t.siteTitle),
  };
}

const highlightIcons = [Leaf, ShieldCheck, Truck];

async function loadCatalog(): Promise<{
  products: OrderFormProduct[];
  deliveryFeeEtb: string;
  providers: PaymentProviderKey[];
} | null> {
  try {
    const [rows, deliveryFeeEtb] = await Promise.all([getActiveProducts(), getDeliveryFee()]);
    return {
      products: rows
        .filter((p) => Number(p.priceEtb) > 0)
        .map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          imagePath: p.imagePath,
          priceEtb: p.priceEtb,
        })),
      deliveryFeeEtb,
      providers: enabledProviders(),
    };
  } catch (err) {
    console.error("[order page] could not load catalog", err);
    return null;
  }
}

/** schema.org Product data from the live catalog, so prices in search match the admin. */
function productStructuredData(products: OrderFormProduct[], locale: Locale, t: Dictionary) {
  return products.map((p) => ({
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || t.meta.productFallbackDescription,
    // Common spellings people search for.
    alternateName: ["bulla", "bula", "ቡላ"],
    category: "Food > Baby & Toddler Food",
    inLanguage: locale,
    image: `${SITE_URL}${p.imagePath}`,
    brand: { "@type": "Brand", name: SITE_NAME },
    manufacturer: { "@type": "Organization", name: COMPANY_NAME, "@id": `${SITE_URL}/#organization` },
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}${localizedPath(locale, "/order")}`,
      priceCurrency: "ETB",
      price: p.priceEtb,
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      areaServed: { "@type": "Country", name: "Ethiopia" },
    },
  }));
}

export default async function OrderPage({ params }: Props) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const catalog = await loadCatalog();

  return (
    <main className="min-h-screen">
      {catalog && catalog.products.length > 0 && <JsonLd data={productStructuredData(catalog.products, lang, t)} />}
      <Navbar />

      <section className="pt-32 md:pt-36 pb-16 md:pb-24 bg-[radial-gradient(circle_at_top_right,var(--color-primary)_0%,transparent_45%)]">
        <div className="container mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-start [&>*]:min-w-0">
          <div className="lg:sticky lg:top-28">
            <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-4">
              {t.order.titleBefore}<span className="text-accent">{t.order.titleHighlight}</span>{t.order.titleAfter}
            </h1>
            <p className="text-lg text-foreground/70 mb-8 max-w-lg">
              {t.order.intro}
            </p>

            <div className="relative w-full max-w-md aspect-square rounded-[2.5rem] bg-white border border-border shadow-xl overflow-hidden mb-8">
              <Image
                src="/images/packageImage.png"
                alt={t.order.packAlt}
                fill
                className="object-contain p-8"
                priority
              />
            </div>

            <ul className="space-y-3">
              {t.order.highlights.map((text, i) => {
                const Icon = highlightIcons[i] ?? Leaf;
                return (
                <li key={text} className="flex items-center gap-3 text-foreground/80">
                  <span className="w-9 h-9 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  {text}
                </li>
                );
              })}
            </ul>
          </div>

          <OrderForm catalog={catalog} />
        </div>
      </section>

      <CTASection />
    </main>
  );
}
