import Link from "next/link";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db/db";
import { orders, fulfillmentStatusEnum, paymentStatusEnum, type FulfillmentStatus, type PaymentStatus } from "@/server/db/schema";
import { requireAdmin } from "@/server/admin/auth";
import { formatEtb } from "@/lib/money";
import { FulfillmentBadge, PageHeader, PaymentBadge, adminButtonSecondary, adminInput, adminSelect } from "@/components/admin/ui";

const PAGE_SIZE = 25;

type SearchParams = Promise<{ q?: string; payment?: string; fulfillment?: string; page?: string }>;

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const payment = paymentStatusEnum.enumValues.includes(sp.payment as PaymentStatus) ? (sp.payment as PaymentStatus) : undefined;
  const fulfillment = fulfillmentStatusEnum.enumValues.includes(sp.fulfillment as FulfillmentStatus)
    ? (sp.fulfillment as FulfillmentStatus)
    : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const filters: SQL[] = [];
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    filters.push(or(ilike(orders.customerName, like), ilike(orders.customerPhone, like), ilike(orders.txRef, like))!);
  }
  if (payment) filters.push(eq(orders.paymentStatus, payment));
  if (fulfillment) filters.push(eq(orders.fulfillmentStatus, fulfillment));
  const where = filters.length ? and(...filters) : undefined;

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: orders.id,
        createdAt: orders.createdAt,
        customerName: orders.customerName,
        customerPhone: orders.customerPhone,
        city: orders.city,
        totalEtb: orders.totalEtb,
        provider: orders.provider,
        paymentStatus: orders.paymentStatus,
        fulfillmentStatus: orders.fulfillmentStatus,
        // Table-qualified on purpose: inside the subquery an unqualified "id" would bind to order_items.id.
        items: sql<string>`(select string_agg(oi.quantity || ' × ' || oi.product_name, ', ' order by oi.product_name) from order_items oi where oi.order_id = "orders"."id")`,
      })
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(orders).where(where),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (payment) params.set("payment", payment);
    if (fulfillment) params.set("fulfillment", fulfillment);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/admin/orders${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Orders">
        <span className="text-sm text-foreground/60">{total} order{total === 1 ? "" : "s"}</span>
      </PageHeader>

      <form className="flex flex-wrap gap-3 mb-5" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, phone or reference" className={`${adminInput} max-w-xs`} />
        <select name="payment" defaultValue={payment ?? ""} className={adminSelect} aria-label="Payment status">
          <option value="">Any payment</option>
          {paymentStatusEnum.enumValues.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select name="fulfillment" defaultValue={fulfillment ?? ""} className={adminSelect} aria-label="Fulfillment status">
          <option value="">Any fulfillment</option>
          {fulfillmentStatusEnum.enumValues.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button type="submit" className={adminButtonSecondary}>Filter</button>
        {(q || payment || fulfillment) && <Link href="/admin/orders" className="self-center text-sm text-foreground/60 hover:underline">Clear</Link>}
      </form>

      <div className="bg-white rounded-2xl border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-foreground/60 border-b border-border">
            <tr>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Items</th>
              <th className="px-4 py-3 font-medium text-right">Total</th>
              <th className="px-4 py-3 font-medium">Paid via</th>
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium">Fulfillment</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-foreground/50">No orders found.</td></tr>
            )}
            {rows.map((o) => (
              <tr key={o.id} className="border-b border-border last:border-0 hover:bg-muted/50">
                <td className="px-4 py-3 whitespace-nowrap">
                  <Link href={`/admin/orders/${o.id}`} className="font-medium text-accent hover:underline">
                    {o.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium">{o.customerName}</div>
                  <div className="text-foreground/60">{o.customerPhone} · {o.city}</div>
                </td>
                <td className="px-4 py-3 max-w-xs truncate" title={o.items ?? ""}>{o.items}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap font-medium">{formatEtb(o.totalEtb)}</td>
                <td className="px-4 py-3 capitalize">{o.provider}</td>
                <td className="px-4 py-3"><PaymentBadge status={o.paymentStatus} /></td>
                <td className="px-4 py-3"><FulfillmentBadge status={o.fulfillmentStatus} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          {page > 1 ? <Link href={link(page - 1)} className={adminButtonSecondary}>Previous</Link> : <span />}
          <span className="text-foreground/60">Page {page} of {pages}</span>
          {page < pages ? <Link href={link(page + 1)} className={adminButtonSecondary}>Next</Link> : <span />}
        </div>
      )}
    </>
  );
}
