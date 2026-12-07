import Image from "next/image";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/server/db/db";
import { products } from "@/server/db/schema";
import { requireAdmin } from "@/server/admin/auth";
import PriceForm from "@/components/admin/PriceForm";
import { PageHeader, adminButton } from "@/components/admin/ui";

export default async function AdminProductsPage() {
  await requireAdmin();
  const rows = await db.select().from(products).orderBy(asc(products.sortOrder), asc(products.name));

  return (
    <>
      <PageHeader title="Products">
        <Link href="/admin/products/new" className={adminButton}><Plus className="w-4 h-4" /> New product</Link>
      </PageHeader>
      <p className="text-sm text-foreground/60 mb-4">Change a price and press Save; the order page updates straight away. Click a product name to edit everything else.</p>
      <div className="bg-white rounded-2xl border border-border divide-y divide-border">
        {rows.length === 0 && <p className="p-8 text-center text-foreground/50">No products yet.</p>}
        {rows.map((p) => (
          <div key={p.id} className="flex flex-wrap sm:flex-nowrap items-center gap-4 p-4">
            <Link href={`/admin/products/${p.id}`} className="flex flex-1 min-w-[12rem] items-center gap-4 group">
              <div className="relative w-14 h-14 rounded-xl bg-muted overflow-hidden shrink-0">
                <Image src={p.imagePath} alt="" fill sizes="56px" className="object-contain p-1" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold group-hover:text-accent group-hover:underline">{p.name}</p>
                <p className="text-sm text-foreground/60 truncate">{p.description || "—"}</p>
              </div>
            </Link>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.active ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
              {p.active ? "Available" : "Hidden"}
            </span>
            <PriceForm id={p.id} priceEtb={p.priceEtb} name={p.name} />
          </div>
        ))}
      </div>
    </>
  );
}
