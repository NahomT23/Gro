import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/server/db/db";
import { products } from "@/server/db/schema";
import { requireAdmin } from "@/server/admin/auth";
import { deleteProductAction } from "@/app/admin/actions";
import ProductForm from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [p] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!p) notFound();

  return (
    <>
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-sm text-foreground/60 hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Products
      </Link>
      <PageHeader title={`Edit ${p.name}`} />
      <ProductForm
        product={{
          id: p.id,
          name: p.name,
          description: p.description,
          imagePath: p.imagePath,
          priceEtb: Number(p.priceEtb) > 0 ? p.priceEtb : "",
          sortOrder: p.sortOrder,
          active: p.active,
        }}
      />
      <form action={deleteProductAction} className="mt-6 max-w-2xl">
        <input type="hidden" name="id" value={p.id} />
        <button type="submit" className="text-sm text-red-600 hover:underline">Delete product</button>
        <p className="text-xs text-foreground/50 mt-1">Products that already have orders are hidden instead of deleted, so order history stays intact.</p>
      </form>
    </>
  );
}
