import { requireAdmin } from "@/server/admin/auth";
import { getDeliveryFee } from "@/server/orders";
import { enabledProviders } from "@/lib/env";
import SettingsForm from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [fee, providers] = [await getDeliveryFee(), enabledProviders()];
  return (
    <>
      <PageHeader title="Settings" />
      <SettingsForm deliveryFeeEtb={fee} />
      <section className="bg-white rounded-2xl border border-border p-6 max-w-md mt-6 text-sm">
        <h2 className="font-bold mb-2">Payment methods</h2>
        <ul className="space-y-1">
          <li>Chapa: {providers.includes("chapa") ? <span className="text-green-700 font-semibold">configured</span> : <span className="text-foreground/50">not configured</span>}</li>
          <li>Telebirr: {providers.includes("telebirr") ? <span className="text-green-700 font-semibold">configured</span> : <span className="text-foreground/50">not configured</span>}</li>
        </ul>
        <p className="text-xs text-foreground/50 mt-3">Payment keys are set in the server&apos;s environment variables (see .env.example), not here.</p>
      </section>
    </>
  );
}
