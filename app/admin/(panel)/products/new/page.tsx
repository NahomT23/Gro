import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/server/admin/auth";
import ProductForm from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";

export default async function NewProductPage() {
  await requireAdmin();
  return (
    <>
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-sm text-foreground/60 hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Products
      </Link>
      <PageHeader title="New product" />
      <ProductForm product={{ name: "", description: "", imagePath: "/images/packageImage.png", priceEtb: "", sortOrder: 0, active: false }} />
    </>
  );
}
