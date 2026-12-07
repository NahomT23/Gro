import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { db } from "@/server/db/db";
import { orderItems, orders, fulfillmentStatusEnum } from "@/server/db/schema";
import { requireAdmin } from "@/server/admin/auth";
import { formatEtb } from "@/lib/money";
import { recheckPaymentAction, updateFulfillmentAction } from "@/app/admin/actions";
import { FulfillmentBadge, PageHeader, PaymentBadge, adminButton, adminButtonSecondary, adminInput } from "@/components/admin/ui";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) notFound();
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.productName));

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4 py-2 border-b border-border last:border-0">
      <dt className="text-foreground/60">{label}</dt>
      <dd className="text-right font-medium break-all">{value}</dd>
    </div>
  );

  return (
    <>
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-sm text-foreground/60 hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> All orders
      </Link>
      <PageHeader title={`Order from ${order.customerName}`}>
        <div className="flex gap-2"><PaymentBadge status={order.paymentStatus} /><FulfillmentBadge status={order.fulfillmentStatus} /></div>
      </PageHeader>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-2xl border border-border p-6">
            <h2 className="font-bold mb-3">Items</h2>
            <table className="w-full text-sm">
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="border-b border-border">
                    <td className="py-2">{i.quantity} × {i.productName}</td>
                    <td className="py-2 text-right text-foreground/60">{formatEtb(i.unitPriceEtb)} each</td>
                    <td className="py-2 text-right font-medium">{formatEtb(Number(i.unitPriceEtb) * i.quantity)}</td>
                  </tr>
                ))}
                <tr><td className="pt-3 text-foreground/60" colSpan={2}>Delivery</td><td className="pt-3 text-right">{formatEtb(order.deliveryFeeEtb)}</td></tr>
                <tr><td className="pt-1 font-bold" colSpan={2}>Total</td><td className="pt-1 text-right font-bold">{formatEtb(order.totalEtb)}</td></tr>
              </tbody>
            </table>
          </section>

          <section className="bg-white rounded-2xl border border-border p-6">
            <h2 className="font-bold mb-3">Customer</h2>
            <dl className="text-sm">
              {row("Name", order.customerName)}
              {row("Phone", <a href={`tel:${order.customerPhone}`} className="text-accent hover:underline">{order.customerPhone}</a>)}
              {row("Email", order.customerEmail ? <a href={`mailto:${order.customerEmail}`} className="text-accent hover:underline">{order.customerEmail}</a> : "—")}
              {row("City / area", order.city)}
              {row("Notes", order.notes || "—")}
            </dl>
          </section>
        </div>

        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-border p-6">
            <h2 className="font-bold mb-3">Fulfillment</h2>
            {/* key: remount after a save so the select shows the saved status (React resets forms after actions). */}
            <form key={order.fulfillmentStatus} action={updateFulfillmentAction} className="space-y-3">
              <input type="hidden" name="id" value={order.id} />
              <select name="fulfillmentStatus" defaultValue={order.fulfillmentStatus} className={adminInput} aria-label="Fulfillment status">
                {fulfillmentStatusEnum.enumValues.map((s) => (
                  <option key={s} value={s} disabled={order.paymentStatus !== "PAID" && s !== "CANCELLED" && s !== order.fulfillmentStatus}>{s}</option>
                ))}
              </select>
              <button type="submit" className={`${adminButton} w-full`}>Update status</button>
              {order.paymentStatus !== "PAID" && <p className="text-xs text-foreground/50">Only paid orders can be processed or delivered.</p>}
            </form>
          </section>

          <section className="bg-white rounded-2xl border border-border p-6">
            <h2 className="font-bold mb-3">Payment</h2>
            <dl className="text-sm mb-4">
              {row("Provider", <span className="capitalize">{order.provider}</span>)}
              {row("Status", <PaymentBadge status={order.paymentStatus} />)}
              {row("Paid at", order.paidAt ? order.paidAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—")}
              {row("Reference", order.txRef)}
              {order.providerRef && row("Provider ref", order.providerRef)}
              {order.failureReason && row("Failure", order.failureReason)}
              {row("Created", order.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }))}
            </dl>
            {order.paymentStatus === "PENDING" && (
              <form action={recheckPaymentAction}>
                <input type="hidden" name="id" value={order.id} />
                <button type="submit" className={`${adminButtonSecondary} w-full`}><RefreshCw className="w-4 h-4" /> Re-check payment</button>
              </form>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
