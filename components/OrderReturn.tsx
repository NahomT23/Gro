"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, XCircle, Loader2, RefreshCw } from "lucide-react";
import { useI18n } from "./I18nProvider";

/**
 * Ported from target-jobs `company/(dashboard)/subscription/return/page.tsx`:
 * poll the cheap DB-backed status, and run one live reconcile against the
 * provider as a backstop in case the webhook is late or can't reach us.
 */

const MAX_POLL_MS = 30_000;
const POLL_INTERVAL_MS = 2_000;

interface OrderView {
  txRef: string;
  paymentStatus: "PENDING" | "PAID" | "FAILED";
  provider: "chapa" | "telebirr";
  subtotalEtb: string;
  deliveryFeeEtb: string;
  totalEtb: string;
  items: { productName: string; unitPriceEtb: string; quantity: number }[];
}

export default function OrderReturn() {
  const { t, href } = useI18n();
  const r = t.orderReturn;
  const params = useSearchParams();
  // Chapa can append its own params to the return URL; tx_ref is what we set.
  const txRef = params.get("tx_ref") ?? params.get("trx_ref") ?? "";

  const [view, setView] = useState<OrderView | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [checking, setChecking] = useState(false);
  const reconciled = useRef(false);

  const reconcile = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/orders/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txRef }),
      });
      if (res.status === 404) setNotFound(true);
      else if (res.ok) setView((await res.json()) as OrderView);
    } finally {
      setChecking(false);
    }
  }, [txRef]);

  // One live reconcile when the payer lands here.
  useEffect(() => {
    if (!txRef || reconciled.current) return;
    reconciled.current = true;
    void reconcile();
  }, [txRef, reconcile]);

  // Poll the DB status until it leaves PENDING or we time out.
  useEffect(() => {
    if (!txRef) return;
    const started = Date.now();
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      const res = await fetch(`/api/orders/status?tx_ref=${encodeURIComponent(txRef)}`, { cache: "no-store" });
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as OrderView;
        setView(data);
        if (data.paymentStatus !== "PENDING") return;
      }
      if (Date.now() - started > MAX_POLL_MS) {
        setTimedOut(true);
        return;
      }
      setTimeout(tick, POLL_INTERVAL_MS);
    };
    void tick();
    return () => {
      stopped = true;
    };
  }, [txRef]);

  if (!txRef || notFound) {
    return (
      <StatusCard icon={<XCircle className="w-14 h-14 text-red-500" />} title={r.notFoundTitle}>
        <p className="text-foreground/70 mb-6">{r.notFoundBody}</p>
        <Link href={href("/order")} className="inline-block bg-primary text-primary-foreground px-6 py-3 rounded-2xl font-bold">{r.backToOrder}</Link>
      </StatusCard>
    );
  }

  if (!view) {
    return (
      <StatusCard icon={<Loader2 className="w-14 h-14 text-accent animate-spin" />} title={r.checkingTitle}>
        <p className="text-foreground/70">{r.checkingBody}</p>
      </StatusCard>
    );
  }

  const summary = <OrderSummary view={view} />;

  if (view.paymentStatus === "PAID") {
    return (
      <StatusCard icon={<CheckCircle2 className="w-14 h-14 text-accent" />} title={r.paidTitle}>
        <p className="text-foreground/70 mb-6">{r.paidBody}</p>
        {summary}
        <Link href={href("/")} className="inline-block mt-6 text-accent font-bold hover:underline">{r.backHome}</Link>
      </StatusCard>
    );
  }

  if (view.paymentStatus === "FAILED") {
    return (
      <StatusCard icon={<XCircle className="w-14 h-14 text-red-500" />} title={r.failedTitle}>
        <p className="text-foreground/70 mb-6">{r.failedBody}</p>
        {summary}
        <Link href={href("/order")} className="inline-block mt-6 bg-primary text-primary-foreground px-6 py-3 rounded-2xl font-bold">{r.tryAgain}</Link>
      </StatusCard>
    );
  }

  return (
    <StatusCard icon={<Clock className="w-14 h-14 text-primary" />} title={timedOut ? r.timedOutTitle : r.pendingTitle}>
      <p className="text-foreground/70 mb-6">
        {timedOut ? r.timedOutBody : r.pendingBody}
      </p>
      {summary}
      <button
        type="button"
        onClick={() => void reconcile()}
        disabled={checking}
        className="mt-6 inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-2xl font-bold disabled:opacity-60"
      >
        <RefreshCw className={`w-4 h-4 ${checking ? "animate-spin" : ""}`} /> {r.checkAgain}
      </button>
    </StatusCard>
  );
}

function StatusCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-[2.5rem] border border-border shadow-xl p-8 md:p-12 text-center" role="status">
      <div className="flex justify-center mb-4">{icon}</div>
      <h1 className="text-2xl md:text-3xl font-bold mb-3">{title}</h1>
      {children}
    </div>
  );
}

function OrderSummary({ view }: { view: OrderView }) {
  const { t, money } = useI18n();
  return (
    <div className="text-left rounded-2xl bg-background p-5 text-sm">
      <ul className="space-y-1.5 mb-3">
        {view.items.map((i) => (
          <li key={i.productName} className="flex justify-between gap-4">
            <span>{i.quantity} × {i.productName}</span>
            <span>{money(Number(i.unitPriceEtb) * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between text-foreground/60"><span>{t.form.delivery}</span><span>{money(view.deliveryFeeEtb)}</span></div>
      <div className="flex justify-between font-bold text-base pt-2 mt-2 border-t border-border"><span>{t.form.total}</span><span>{money(view.totalEtb)}</span></div>
      <p className="text-xs text-foreground/50 mt-3 break-all">{t.orderReturn.reference}: {view.txRef}</p>
    </div>
  );
}
