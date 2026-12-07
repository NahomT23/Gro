import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/db";
import { orderItems, orders, products, settings } from "@/server/db/schema";
import { enabledProviders } from "@/lib/env";
import { fromSantim, toSantim } from "@/lib/money";
import { locales } from "@/lib/i18n/config";
import { startCheckout } from "@/server/payments/checkout";
import { markOrderFailed } from "@/server/payments/fulfill";

export const createOrderSchema = z.object({
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .min(1, "Choose at least one product")
    .max(20),
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{9,15}$/, "Enter a valid phone number"),
  customerEmail: z.union([z.string().trim().email().max(200), z.literal("")]).optional(),
  city: z.string().trim().min(2).max(100),
  notes: z.string().trim().max(500).optional(),
  provider: z.enum(["chapa", "telebirr"]),
  locale: z.enum(locales).default("en"),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export type OrderErrorCode = "provider_unavailable" | "product_unavailable" | "no_price" | "checkout_failed";

/** Expected failure; `code` is translated on the client (see `errors` in lib/i18n). */
export class OrderError extends Error {
  constructor(
    public readonly code: OrderErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export async function getActiveProducts() {
  return db.select().from(products).where(eq(products.active, true)).orderBy(asc(products.sortOrder), asc(products.name));
}

export async function getDeliveryFee(): Promise<string> {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  return row?.deliveryFeeEtb ?? "0.00";
}

/**
 * Creates a PENDING order priced entirely from the database (client-sent
 * prices are never read), then starts the provider checkout. Mirrors
 * target-jobs: the row exists before the provider call so the webhook can
 * always find it by tx_ref.
 */
export async function createOrderAndCheckout(input: CreateOrderInput) {
  if (!enabledProviders().includes(input.provider)) {
    throw new OrderError("provider_unavailable", "That payment method isn't available right now.");
  }

  // Merge duplicate product lines.
  const qty = new Map<string, number>();
  for (const i of input.items) qty.set(i.productId, Math.min(99, (qty.get(i.productId) ?? 0) + i.quantity));

  const rows = await db
    .select()
    .from(products)
    .where(and(inArray(products.id, [...qty.keys()]), eq(products.active, true)));
  if (rows.length !== qty.size) throw new OrderError("product_unavailable", "One of the products is no longer available. Please reload the page.");
  if (rows.some((p) => toSantim(p.priceEtb) <= 0)) throw new OrderError("no_price", "One of the products has no price yet.");

  const subtotal = rows.reduce((sum, p) => sum + toSantim(p.priceEtb) * qty.get(p.id)!, 0);
  const delivery = toSantim(await getDeliveryFee());
  const total = subtotal + delivery;

  const txRef = `gro_${randomUUID()}`;
  const order = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(orders)
      .values({
        txRef,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail || null,
        city: input.city,
        notes: input.notes || null,
        subtotalEtb: fromSantim(subtotal),
        deliveryFeeEtb: fromSantim(delivery),
        totalEtb: fromSantim(total),
        provider: input.provider,
      })
      .returning();
    await tx.insert(orderItems).values(
      rows.map((p) => ({
        orderId: created.id,
        productId: p.id,
        productName: p.name,
        unitPriceEtb: p.priceEtb,
        quantity: qty.get(p.id)!,
      })),
    );
    return created;
  });

  const description = rows.map((p) => `${qty.get(p.id)} x ${p.name}`).join(", ");
  try {
    const { redirectUrl, providerRef } = await startCheckout({
      provider: input.provider,
      txRef,
      totalEtb: order.totalEtb,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail,
      description,
      locale: input.locale,
    });
    if (providerRef) {
      await db.update(orders).set({ providerRef, updatedAt: new Date() }).where(eq(orders.id, order.id));
    }
    return { txRef, redirectUrl };
  } catch (err) {
    console.error("[orders] checkout start failed", { txRef, err });
    await markOrderFailed(order.id, err instanceof Error ? err.message : "Checkout could not be started");
    throw new OrderError("checkout_failed", "We couldn't start the payment. Please try again or contact us.");
  }
}
