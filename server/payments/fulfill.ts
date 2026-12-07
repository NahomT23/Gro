import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/db";
import { orders } from "@/server/db/schema";

/**
 * Idempotent payment state transitions, same pattern as target-jobs
 * `src/server/payments/fulfill.ts`: every update is guarded on
 * `payment_status = 'PENDING'`, so the webhook and the return-page reconcile
 * racing on the same order is harmless for whichever loses.
 */

export async function markOrderPaid(orderId: string, providerMeta?: unknown): Promise<boolean> {
  const updated = await db
    .update(orders)
    .set({
      paymentStatus: "PAID",
      paidAt: new Date(),
      updatedAt: new Date(),
      ...(providerMeta !== undefined ? { providerMeta } : {}),
    })
    .where(and(eq(orders.id, orderId), eq(orders.paymentStatus, "PENDING")))
    .returning({ id: orders.id });
  return updated.length > 0;
}

export async function markOrderFailed(
  orderId: string,
  reason: string,
  providerMeta?: unknown,
): Promise<boolean> {
  const updated = await db
    .update(orders)
    .set({
      paymentStatus: "FAILED",
      failureReason: reason,
      updatedAt: new Date(),
      ...(providerMeta !== undefined ? { providerMeta } : {}),
    })
    .where(and(eq(orders.id, orderId), eq(orders.paymentStatus, "PENDING")))
    .returning({ id: orders.id });
  return updated.length > 0;
}
