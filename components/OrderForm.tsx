"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Minus, Plus, Mail, Phone, Loader2, AlertCircle, CreditCard, Smartphone } from "lucide-react";
import { fromSantim, toSantim } from "@/lib/money";
import { fmt } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/en";
import { useI18n } from "./I18nProvider";

const CONTACT_EMAIL = "hello@grobulla.com";
const CONTACT_PHONE = "+251900000000";
const CONTACT_PHONE_DISPLAY = "+251 900 000 000";

export interface OrderFormProduct {
  id: string;
  name: string;
  description: string;
  imagePath: string;
  priceEtb: string;
}

type Provider = "chapa" | "telebirr";

const PROVIDER_INFO: Record<Provider, { label: string; detailKey: "chapaDetail" | "telebirrDetail"; icon: typeof CreditCard }> = {
  chapa: { label: "Chapa", detailKey: "chapaDetail", icon: CreditCard },
  telebirr: { label: "Telebirr", detailKey: "telebirrDetail", icon: Smartphone },
};

type ErrorCode = keyof Dictionary["errors"];

const inputClass =
  "w-full rounded-2xl border border-border bg-background px-4 py-3 text-base outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15";

function ContactFallback() {
  const { t } = useI18n();
  return (
    <div className="mt-8 pt-6 border-t border-border text-sm text-foreground/60 space-y-2">
      <p>{t.form.preferDirect}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <a href={`tel:${CONTACT_PHONE}`} className="inline-flex items-center gap-2 text-foreground hover:text-accent font-medium">
          <Phone className="w-4 h-4" /> {CONTACT_PHONE_DISPLAY}
        </a>
        <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex items-center gap-2 text-foreground hover:text-accent font-medium">
          <Mail className="w-4 h-4" /> {CONTACT_EMAIL}
        </a>
      </div>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="bg-white rounded-[2.5rem] border border-border shadow-xl p-6 md:p-10">{children}</div>;
}

export default function OrderForm({
  catalog,
}: {
  catalog: { products: OrderFormProduct[]; deliveryFeeEtb: string; providers: Provider[] } | null;
}) {
  const { t } = useI18n();
  if (!catalog || catalog.products.length === 0 || catalog.providers.length === 0) {
    return (
      <Card>
        <h2 className="text-2xl md:text-3xl font-bold mb-3">
          {catalog ? t.form.opensSoonTitle : t.form.unavailableTitle}
        </h2>
        <p className="text-foreground/70">
          {catalog ? t.form.opensSoonBody : t.form.unavailableBody}
        </p>
        <ContactFallback />
      </Card>
    );
  }

  return <ActiveOrderForm {...catalog} />;
}

function ActiveOrderForm({
  products,
  deliveryFeeEtb,
  providers,
}: {
  products: OrderFormProduct[];
  deliveryFeeEtb: string;
  providers: Provider[];
}) {
  const { t, locale, money } = useI18n();
  const f = t.form;
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    products.length === 1 ? { [products[0].id]: 1 } : {},
  );
  const [provider, setProvider] = useState<Provider>(providers[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setQty = (id: string, next: number) =>
    setQuantities((q) => ({ ...q, [id]: Math.max(0, Math.min(99, next)) }));

  const { subtotal, delivery, total, count } = useMemo(() => {
    let subtotal = 0;
    let count = 0;
    for (const p of products) {
      const n = quantities[p.id] ?? 0;
      subtotal += toSantim(p.priceEtb) * n;
      count += n;
    }
    const delivery = count > 0 ? toSantim(deliveryFeeEtb) : 0;
    return { subtotal, delivery, total: subtotal + delivery, count };
  }, [products, quantities, deliveryFeeEtb]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (count === 0) {
      setError(f.chooseAtLeastOne);
      return;
    }
    setError(null);
    setSubmitting(true);
    const data = new FormData(e.currentTarget);
    const get = (key: string) => String(data.get(key) ?? "").trim();

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Only product ids and quantities are sent: prices are set by the server.
          items: Object.entries(quantities)
            .filter(([, n]) => n > 0)
            .map(([productId, quantity]) => ({ productId, quantity })),
          customerName: get("name"),
          customerPhone: get("phone"),
          customerEmail: get("email"),
          city: get("city"),
          notes: get("notes"),
          provider,
          locale,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { redirectUrl?: string; code?: string };
      if (!res.ok || !json.redirectUrl) {
        // The API returns an error code; show it in the visitor's language.
        const code = (json.code && json.code in t.errors ? json.code : "generic") as ErrorCode;
        setError(t.errors[code]);
        setSubmitting(false);
        return;
      }
      window.location.assign(json.redirectUrl);
    } catch {
      setError(t.errors.generic);
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <h2 className="text-2xl md:text-3xl font-bold mb-2">{f.yourOrder}</h2>
      <p className="text-foreground/60 mb-8">{f.requiredNote}</p>

      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset className="space-y-3 min-w-0">
          <legend className="font-semibold mb-2">{f.products}</legend>
          {products.map((p) => {
            const n = quantities[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className={`flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-3 rounded-2xl border p-3 transition ${n > 0 ? "border-accent bg-accent/5" : "border-border"}`}
              >
                <div className="relative w-16 h-16 rounded-xl bg-background overflow-hidden shrink-0">
                  <Image src={p.imagePath} alt="" fill sizes="64px" className="object-contain p-1" />
                </div>
                <div className="flex-1 min-w-[9rem]">
                  <p className="font-bold leading-tight">{p.name}</p>
                  {p.description && <p className="text-sm text-foreground/60 truncate">{p.description}</p>}
                  <p className="text-sm font-semibold text-accent mt-0.5">{money(p.priceEtb)}</p>
                </div>
                <div className="ml-auto inline-flex items-center gap-1 rounded-xl border border-border bg-background p-1" role="group" aria-label={fmt(f.quantityOf, { name: p.name })}>
                  <button
                    type="button"
                    onClick={() => setQty(p.id, n - 1)}
                    disabled={n <= 0}
                    className="w-9 h-9 rounded-lg bg-white border border-border flex items-center justify-center hover:bg-muted disabled:opacity-40"
                    aria-label={fmt(f.fewer, { name: p.name })}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <output className="w-8 text-center font-bold" aria-live="polite">{n}</output>
                  <button
                    type="button"
                    onClick={() => setQty(p.id, n + 1)}
                    className="w-9 h-9 rounded-lg bg-white border border-border flex items-center justify-center hover:bg-muted"
                    aria-label={fmt(f.more, { name: p.name })}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </fieldset>

        <div className="grid sm:grid-cols-2 gap-5">
          <label className="block">
            <span className="block font-semibold mb-2">{f.fullName}</span>
            <input name="name" required minLength={2} autoComplete="name" className={inputClass} />
          </label>
          <label className="block">
            <span className="block font-semibold mb-2">{f.phone}</span>
            <input name="phone" type="tel" required autoComplete="tel" placeholder="09..." pattern="\+?[0-9\s\-]{9,15}" className={inputClass} />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          <label className="block">
            <span className="block font-semibold mb-2">{f.email}</span>
            <input name="email" type="email" autoComplete="email" className={inputClass} />
          </label>
          <label className="block">
            <span className="block font-semibold mb-2">{f.city}</span>
            <input name="city" required minLength={2} autoComplete="address-level2" placeholder={f.cityPlaceholder} className={inputClass} />
          </label>
        </div>

        <label className="block">
          <span className="block font-semibold mb-2">{f.notes}</span>
          <textarea name="notes" rows={3} maxLength={500} placeholder={f.notesPlaceholder} className={inputClass} />
        </label>

        <fieldset className="min-w-0">
          <legend className="font-semibold mb-2">{f.payWith}</legend>
          <div className="grid sm:grid-cols-2 gap-3">
            {providers.map((key) => {
              const info = PROVIDER_INFO[key];
              const Icon = info.icon;
              const selected = provider === key;
              return (
                <label
                  key={key}
                  className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition ${selected ? "border-accent bg-accent/5 ring-2 ring-accent/20" : "border-border hover:border-accent/50"}`}
                >
                  <input
                    type="radio"
                    name="provider"
                    value={key}
                    checked={selected}
                    onChange={() => setProvider(key)}
                    className="sr-only"
                  />
                  <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${selected ? "text-accent" : "text-foreground/50"}`} />
                  <span>
                    <span className="block font-bold">{info.label}</span>
                    <span className="block text-sm text-foreground/60">{f[info.detailKey]}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <dl className="rounded-2xl bg-background p-4 space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-foreground/60">{f.subtotal}</dt><dd>{money(fromSantim(subtotal))}</dd></div>
          <div className="flex justify-between"><dt className="text-foreground/60">{f.delivery}</dt><dd>{money(fromSantim(delivery))}</dd></div>
          <div className="flex justify-between text-base font-bold pt-1.5 border-t border-border"><dt>{f.total}</dt><dd>{money(fromSantim(total))}</dd></div>
        </dl>

        {error && (
          <p className="flex items-start gap-2 rounded-2xl bg-red-50 text-red-700 p-4 text-sm font-medium" role="alert">
            <AlertCircle className="w-5 h-5 shrink-0" />
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || count === 0}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-4 rounded-2xl font-bold text-lg shadow-lg hover:shadow-xl transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" /> {f.startingPayment}
            </>
          ) : count === 0 ? (
            f.chooseProduct
          ) : (
            fmt(f.pay, { amount: money(fromSantim(total)) })
          )}
        </button>
        <p className="text-xs text-center text-foreground/50">
          {fmt(f.redirectNote, { provider: PROVIDER_INFO[provider].label })}
        </p>
      </form>

      <ContactFallback />
    </Card>
  );
}
