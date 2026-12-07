"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/server/db/db";
import { orderItems, orders, products, settings, fulfillmentStatusEnum } from "@/server/db/schema";
import { endAdminSession, passwordMatches, requireAdmin, startAdminSession } from "@/server/admin/auth";
import { reconcileOrder } from "@/server/payments/reconcile";
import { toSantim, fromSantim } from "@/lib/money";

export type ActionState =
  | {
      error?: string;
      ok?: string;
      /** Echo of the submitted fields, so the form can refill them after an error. */
      values?: Record<string, string | boolean>;
    }
  | undefined;

// ---------- auth ----------

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const password = String(formData.get("password") ?? "");
  if (!passwordMatches(password)) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 1000));
    return { error: "Wrong password." };
  }
  await startAdminSession();
  redirect("/admin/orders");
}

export async function logoutAction(): Promise<void> {
  await endAdminSession();
  redirect("/admin/login");
}

// ---------- products ----------

const priceSchema = z
  .string()
  .trim()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, "Enter a price like 450 or 450.50");

const productSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  description: z.string().trim().max(300).default(""),
  imagePath: z
    .string()
    .trim()
    .regex(/^\/[A-Za-z0-9/_\-.]+$/, "Use a path inside /public, e.g. /images/packageImage.png"),
  priceEtb: priceSchema,
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  active: z.boolean(),
});

function readProduct(formData: FormData) {
  return productSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    imagePath: formData.get("imagePath"),
    priceEtb: formData.get("priceEtb"),
    sortOrder: formData.get("sortOrder") || 0,
    active: formData.get("active") === "on",
  });
}

export async function saveProductAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = readProduct(formData);
  const values = {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    imagePath: String(formData.get("imagePath") ?? ""),
    priceEtb: String(formData.get("priceEtb") ?? ""),
    sortOrder: String(formData.get("sortOrder") ?? "0"),
    active: formData.get("active") === "on",
  };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid product", values };
  const data = { ...parsed.data, priceEtb: fromSantim(toSantim(parsed.data.priceEtb)) };
  if (data.active && toSantim(data.priceEtb) <= 0) {
    return { error: "Set a price above 0 before making the product available.", values };
  }

  const rawId = String(formData.get("id") ?? "");
  const id = rawId ? z.string().uuid().parse(rawId) : "";
  if (id) {
    await db.update(products).set({ ...data, updatedAt: new Date() }).where(eq(products.id, id));
  } else {
    await db.insert(products).values(data);
  }
  revalidatePath("/admin/products");
  revalidatePath("/order");
  redirect("/admin/products");
}

/** Quick price change from the products list. */
export async function updatePriceAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = z.string().uuid().parse(formData.get("id"));
  const raw = String(formData.get("priceEtb") ?? "");
  const parsed = priceSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid price", values: { priceEtb: raw } };
  const priceEtb = fromSantim(toSantim(parsed.data));

  const [product] = await db.select({ active: products.active }).from(products).where(eq(products.id, id)).limit(1);
  if (!product) return { error: "Product not found." };
  if (product.active && toSantim(priceEtb) <= 0) {
    return { error: "An available product needs a price above 0. Hide it first.", values: { priceEtb: raw } };
  }

  await db.update(products).set({ priceEtb, updatedAt: new Date() }).where(eq(products.id, id));
  revalidatePath("/admin/products");
  revalidatePath("/order");
  return { ok: "Saved", values: { priceEtb } };
}

export async function deleteProductAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = z.string().uuid().parse(formData.get("id"));
  const [used] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(orderItems)
    .where(eq(orderItems.productId, id));
  if ((used?.n ?? 0) > 0) {
    // Keep order history intact: hide it instead of deleting.
    await db.update(products).set({ active: false, updatedAt: new Date() }).where(eq(products.id, id));
  } else {
    await db.delete(products).where(eq(products.id, id));
  }
  revalidatePath("/admin/products");
  revalidatePath("/order");
  redirect("/admin/products");
}

// ---------- settings ----------

export async function saveSettingsAction(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const raw = String(formData.get("deliveryFeeEtb") ?? "");
  const parsed = priceSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid fee", values: { deliveryFeeEtb: raw } };
  const deliveryFeeEtb = fromSantim(toSantim(parsed.data));
  await db
    .insert(settings)
    .values({ id: 1, deliveryFeeEtb })
    .onConflictDoUpdate({ target: settings.id, set: { deliveryFeeEtb, updatedAt: new Date() } });
  revalidatePath("/order");
  return { ok: "Saved.", values: { deliveryFeeEtb } };
}

// ---------- orders ----------

const fulfillmentSchema = z.enum(fulfillmentStatusEnum.enumValues);

export async function updateFulfillmentAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = z.string().uuid().parse(formData.get("id"));
  const status = fulfillmentSchema.parse(formData.get("fulfillmentStatus"));
  // Only paid orders move through fulfilment; unpaid ones can only be cancelled.
  const allowed =
    status === "CANCELLED"
      ? eq(orders.id, id)
      : and(eq(orders.id, id), eq(orders.paymentStatus, "PAID"));
  await db.update(orders).set({ fulfillmentStatus: status, updatedAt: new Date() }).where(allowed);
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
}

export async function recheckPaymentAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = z.string().uuid().parse(formData.get("id"));
  const [order] = await db.select({ txRef: orders.txRef }).from(orders).where(eq(orders.id, id)).limit(1);
  if (order) await reconcileOrder(order.txRef);
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
}
