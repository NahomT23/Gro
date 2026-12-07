"use client";

import { useActionState } from "react";
import { updatePriceAction } from "@/app/admin/actions";

/** Inline price editor for a row on the admin products list. */
export default function PriceForm({ id, priceEtb, name }: { id: string; priceEtb: string; name: string }) {
  const [state, action, pending] = useActionState(updatePriceAction, undefined);
  // React resets forms after an action; show the saved (or rejected) value.
  const value = String(state?.values?.priceEtb ?? (Number(priceEtb) > 0 ? priceEtb : ""));

  return (
    <form key={value} action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <div className="flex items-center gap-2">
        <label className="flex items-center rounded-xl border border-border bg-white focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
          <span className="pl-3 text-xs font-semibold text-foreground/50">ETB</span>
          <input
            name="priceEtb"
            required
            inputMode="decimal"
            defaultValue={value}
            placeholder="0.00"
            aria-label={`Price of ${name} in ETB`}
            className="w-24 bg-transparent px-2 py-2 text-sm font-semibold text-right outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-accent text-accent-foreground px-3 py-2 text-sm font-semibold hover:bg-accent/90 disabled:opacity-60"
        >
          {pending ? "..." : "Save"}
        </button>
      </div>
      {state?.error && <p className="text-xs text-red-600 max-w-[16rem] text-right" role="alert">{state.error}</p>}
      {state?.ok && <p className="text-xs text-green-700" role="status">{state.ok}</p>}
    </form>
  );
}
