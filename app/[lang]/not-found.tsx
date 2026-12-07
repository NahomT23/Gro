"use client";

import Link from "next/link";
import Navbar from "@/components/Navbar";
import { useI18n } from "@/components/I18nProvider";

export default function NotFound() {
  const { t, href } = useI18n();
  return (
    <main className="min-h-screen">
      <Navbar />
      <section className="pt-40 pb-24 container mx-auto px-6 text-center max-w-xl">
        <title>{`${t.notFound.title} | Gro Bulla`}</title>
        <meta name="robots" content="noindex" />
        <p className="text-6xl font-bold text-accent mb-4">404</p>
        <h1 className="text-3xl md:text-4xl font-bold mb-3">{t.notFound.title}</h1>
        <p className="text-foreground/70 mb-8">{t.notFound.body}</p>
        <Link href={href("/")} className="inline-block bg-primary text-primary-foreground px-6 py-3 rounded-2xl font-bold">
          {t.notFound.home}
        </Link>
      </section>
    </main>
  );
}
