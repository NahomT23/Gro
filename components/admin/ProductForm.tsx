"use client";

import { useActionState } from "react";
import { saveProductAction } from "@/app/admin/actions";
import { adminButton, adminInput } from "./ui";

export interface ProductFormValues {
  id?: string;
  name: string;
  description: string;
  imagePath: string;
  priceEtb: string;
  sortOrder: number;
  active: boolean;
}

export default function ProductForm({ product }: { product: ProductFormValues }) {
  const [state, action, pending] = useActionState(saveProductAction, undefined);
  // React resets forms after an action; refill with what was submitted.
  const v = state?.values
    ? {
        name: String(state.values.name ?? ""),
        description: String(state.values.description ?? ""),
        imagePath: String(state.values.imagePath ?? ""),
        priceEtb: String(state.values.priceEtb ?? ""),
        sortOrder: Number(state.values.sortOrder ?? 0),
        active: state.values.active === true,
      }
    : product;
  return (
    <form key={JSON.stringify(v)} action={action} className="bg-white rounded-2xl border border-border p-6 space-y-5 max-w-2xl">
      {product.id && <input type="hidden" name="id" value={product.id} />}
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5">Name *</span>
        <input name="name" required maxLength={100} defaultValue={v.name} placeholder="e.g. Gro Bulla 500g" className={adminInput} />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5">Description</span>
        <input name="description" maxLength={300} defaultValue={v.description} placeholder="Short line shown under the name" className={adminInput} />
      </label>
      <div className="grid sm:grid-cols-2 gap-5">
        <label className="block">
          <span className="block text-sm font-semibold mb-1.5">Price (ETB) *</span>
          <input name="priceEtb" required inputMode="decimal" defaultValue={v.priceEtb} placeholder="450.00" className={adminInput} />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold mb-1.5">Display order</span>
          <input name="sortOrder" type="number" min={0} max={9999} defaultValue={v.sortOrder} className={adminInput} />
        </label>
      </div>
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5">Image path *</span>
        <input name="imagePath" required defaultValue={v.imagePath} className={adminInput} />
        <span className="block text-xs text-foreground/50 mt-1">An image in the site&apos;s public folder, e.g. /images/packageImage.png</span>
      </label>
      <label className="flex items-center gap-3">
        <input name="active" type="checkbox" defaultChecked={v.active} className="w-4 h-4 accent-[var(--accent)]" />
        <span className="text-sm font-semibold">Available on the order page</span>
      </label>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className={adminButton}>{pending ? "Saving..." : "Save product"}</button>
    </form>
  );
}
