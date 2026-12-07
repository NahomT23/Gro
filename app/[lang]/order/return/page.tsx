import type { Metadata } from "next";
import { Suspense } from "react";
import Navbar from "@/components/Navbar";
import CTASection from "@/components/CTASection";
import OrderReturn from "@/components/OrderReturn";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const title = isLocale(lang) ? getDictionary(lang).meta.orderStatusTitle : "Order status";
  return { title, robots: { index: false } };
}

export default function OrderReturnPage() {
  return (
    <main className="min-h-screen">
      <Navbar />
      <section className="pt-32 md:pt-36 pb-16 md:pb-24 bg-[radial-gradient(circle_at_top_right,var(--color-primary)_0%,transparent_45%)]">
        <div className="container mx-auto px-6 max-w-2xl">
          <Suspense fallback={null}>
            <OrderReturn />
          </Suspense>
        </div>
      </section>
      <CTASection />
    </main>
  );
}
