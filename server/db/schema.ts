import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/** Money is stored as numeric(10,2) and read back as a string, e.g. "450.00". */
const money = (name: string) => numeric(name, { precision: 10, scale: 2 });

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  imagePath: text("image_path").notNull().default("/images/packageImage.png"),
  priceEtb: money("price_etb").notNull().default("0"),
  active: boolean("active").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
});

/** Single-row table (id is always 1). */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  deliveryFeeEtb: money("delivery_fee_etb").notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentProviderEnum = pgEnum("payment_provider", ["chapa", "telebirr"]);
export const paymentStatusEnum = pgEnum("payment_status", ["PENDING", "PAID", "FAILED"]);
export const fulfillmentStatusEnum = pgEnum("fulfillment_status", [
  "NEW",
  "PROCESSING",
  "DELIVERED",
  "CANCELLED",
]);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Sent to the provider as tx_ref / merch_order_id. */
    txRef: text("tx_ref").notNull().unique(),

    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerEmail: text("customer_email"),
    city: text("city").notNull(),
    notes: text("notes"),

    subtotalEtb: money("subtotal_etb").notNull(),
    deliveryFeeEtb: money("delivery_fee_etb").notNull(),
    totalEtb: money("total_etb").notNull(),

    provider: paymentProviderEnum("provider").notNull(),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("PENDING"),
    fulfillmentStatus: fulfillmentStatusEnum("fulfillment_status").notNull().default("NEW"),
    providerRef: text("provider_ref"),
    providerMeta: jsonb("provider_meta"),
    failureReason: text("failure_reason"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("orders_created_at_idx").on(t.createdAt),
    index("orders_payment_status_idx").on(t.paymentStatus),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    /** Snapshots: later product edits don't rewrite past orders. */
    productName: text("product_name").notNull(),
    unitPriceEtb: money("unit_price_etb").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [index("order_items_order_id_idx").on(t.orderId)],
);

export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type PaymentStatus = (typeof paymentStatusEnum.enumValues)[number];
export type FulfillmentStatus = (typeof fulfillmentStatusEnum.enumValues)[number];
