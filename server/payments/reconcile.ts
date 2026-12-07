import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db/db";
import { orderItems, orders, type PaymentStatus } from "@/server/db/schema";
import { toSantim } from "@/lib/money";
import { getPaymentLib } from "./paymenProcessing";
import { markOrderFailed, markOrderPaid } from "./fulfill";

/**
 * Payment reconciliation: the single place that turns a provider verification
 * result into a paid order. Both confirmation paths funnel through here
 * (as in target-jobs `src/server/payments/reconcile.ts`):
 *
 *   1. The provider webhook: async, authoritative.
 *   2. The return page: a synchronous backstop when the payer lands back.
 *
 * The provider is read from the order row, never from the request. The
 * provider is always re-queried; webhook bodies are never trusted for status.
 * Unlike target-jobs, the verified amount and currency must also match the
 * order total, or the order is marked FAILED.
 */

export interface OrderView {
  txRef: string;
  paymentStatus: PaymentStatus;
  provider: "chapa" | "telebirr";
  subtotalEtb: string;
  deliveryFeeEtb: string;
  totalEtb: string;
  items: { productName: string; unitPriceEtb: string; quantity: number }[];
  createdAt: string;
}

/** DB-only read for status polling. Contains no customer personal data. */
export async function getOrderView(txRef: string): Promise<OrderView | null> {
  const [order] = await db.select().from(orders).where(eq(orders.txRef, txRef)).limit(1);
  if (!order) return null;
  const items = await db
    .select({
      productName: orderItems.productName,
      unitPriceEtb: orderItems.unitPriceEtb,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id))
    .orderBy(asc(orderItems.productName));
  return {
    txRef: order.txRef,
    paymentStatus: order.paymentStatus,
    provider: order.provider,
    subtotalEtb: order.subtotalEtb,
    deliveryFeeEtb: order.deliveryFeeEtb,
    totalEtb: order.totalEtb,
    items,
    createdAt: order.createdAt.toISOString(),
  };
}

interface Verified {
  status: "pending" | "success" | "failed" | "refunded" | "unknown";
  amount: string | null;
  currency: string | null;
  raw: unknown;
}

/** Pulls the verified amount/currency out of each provider's raw response. */
async function verifyWithProvider(provider: "chapa" | "telebirr", txRef: string): Promise<Verified> {
  const lib = getPaymentLib();
  if (provider === "chapa") {
    const result = await lib.checkPaymentStatus({ provider: "chapa", method: "telebirr", mode: "web", txId: txRef });
    // raw.data is the Chapa verify response: { status, message, data: { amount, currency, ... } }
    const data = (result.raw as { data?: { data?: { amount?: unknown; currency?: unknown } } }).data?.data;
    return {
      status: result.common.status,
      amount: data?.amount != null ? String(data.amount) : null,
      currency: data?.currency != null ? String(data.currency) : null,
      raw: result.raw,
    };
  }
  const result = await lib.checkPaymentStatus({ provider: "telebirr", method: "telebirr", mode: "web", txId: txRef });
  // raw.data is Telebirr's queryOrder response: { result, biz_content: { total_amount, trans_currency, ... } }
  const biz = (result.raw as { data?: { biz_content?: { total_amount?: unknown; trans_currency?: unknown } } }).data
    ?.biz_content;
  return {
    status: result.common.status,
    amount: biz?.total_amount != null ? String(biz.total_amount) : null,
    currency: biz?.trans_currency != null ? String(biz.trans_currency) : "ETB",
    raw: result.raw,
  };
}

/**
 * Re-verifies an order with its provider and applies the matching idempotent
 * transition. Returns the up-to-date view, or null if there's no such order.
 * Orders already PAID/FAILED are returned without another provider call.
 */
export async function reconcileOrder(txRef: string): Promise<OrderView | null> {
  const [order] = await db.select().from(orders).where(eq(orders.txRef, txRef)).limit(1);
  if (!order) return null;
  if (order.paymentStatus !== "PENDING") return getOrderView(txRef);

  let verified: Verified;
  try {
    verified = await verifyWithProvider(order.provider, txRef);
  } catch (err) {
    console.warn("[reconcile] provider verification failed; leaving order pending", { txRef, err });
    return getOrderView(txRef);
  }

  if (verified.status === "success") {
    const amountOk = verified.amount !== null && toSantim(verified.amount) === toSantim(order.totalEtb);
    const currencyOk = (verified.currency ?? "").toUpperCase() === "ETB";
    if (amountOk && currencyOk) {
      await markOrderPaid(order.id, verified.raw);
    } else {
      console.error("[reconcile] amount/currency mismatch", {
        txRef,
        expected: order.totalEtb,
        got: verified.amount,
        currency: verified.currency,
      });
      await markOrderFailed(
        order.id,
        `Paid amount ${verified.amount ?? "?"} ${verified.currency ?? ""} does not match order total ${order.totalEtb} ETB`,
        verified.raw,
      );
    }
  } else if (verified.status === "failed") {
    await markOrderFailed(order.id, `${order.provider} reported the payment as failed`, verified.raw);
  }

  return getOrderView(txRef);
}
