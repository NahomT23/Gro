"use client";

import { useActionState } from "react";
import { saveSettingsAction } from "@/app/admin/actions";
import { adminButton, adminInput } from "./ui";

export default function SettingsForm({ deliveryFeeEtb }: { deliveryFeeEtb: string }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  const value = String(state?.values?.deliveryFeeEtb ?? deliveryFeeEtb);
  return (
    <form key={value} action={action} className="bg-white rounded-2xl border border-border p-6 space-y-5 max-w-md">
      <label className="block">
        <span className="block text-sm font-semibold mb-1.5">Delivery fee (ETB)</span>
        <input name="deliveryFeeEtb" required inputMode="decimal" defaultValue={value} className={adminInput} />
        <span className="block text-xs text-foreground/50 mt-1">Added once per order. Use 0 for free delivery.</span>
      </label>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700" role="status">{state.ok}</p>}
      <button type="submit" disabled={pending} className={adminButton}>{pending ? "Saving..." : "Save"}</button>
    </form>
  );
}
