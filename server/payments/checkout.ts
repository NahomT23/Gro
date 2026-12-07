import "server-only";
import { env, type PaymentProviderKey } from "@/lib/env";
import { localizedPath, type Locale } from "@/lib/i18n/config";
import { getPaymentLib, type RawInitiateResultByProvider } from "./paymenProcessing";

/**
 * Starts a hosted payment for an order and returns where to send the payer.
 * Modelled on target-jobs `src/server/payments/checkout.ts`, extended to
 * direct Telebirr.
 *
 * Chapa's checkout page handles method selection (Telebirr, M-Pesa, CBE Birr,
 * cards...), so the `method` passed for Chapa is only a routing hint.
 */

export interface CheckoutInput {
  provider: PaymentProviderKey;
  txRef: string;
  totalEtb: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  description: string;
  /** Language of the page the customer ordered from; they return to the same language. */
  locale: Locale;
}

export interface CheckoutResult {
  redirectUrl: string;
  providerRef: string | null;
}

export function returnUrlFor(txRef: string, locale: Locale): string {
  return `${env.APP_URL}${localizedPath(locale, "/order/return")}?tx_ref=${encodeURIComponent(txRef)}`;
}

function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") || parts[0] || "" };
}

export async function startCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const lib = getPaymentLib();
  const amount = Number(input.totalEtb);
  const returnUrl = returnUrlFor(input.txRef, input.locale);

  if (input.provider === "chapa") {
    const { firstName, lastName } = splitName(input.customerName);
    const result = await lib.initiatePayment({
      provider: "chapa",
      method: "telebirr",
      mode: "web",
      amount,
      phone: input.customerPhone,
      // Chapa requires an email field; it's optional for our customers.
      email: input.customerEmail || "",
      firstName,
      lastName,
      reference: input.txRef,
      callbackUrl: `${env.APP_URL}/api/webhooks/chapa`,
      returnUrl,
      title: "Gro Bulla order",
      description: input.description,
    });
    const raw = result.raw as RawInitiateResultByProvider["chapa"];
    const redirectUrl = result.common.redirectUrl;
    if (result.common.status === "failed" || !redirectUrl) {
      const message = raw.data?.message ?? "no checkout_url returned";
      throw new Error(`Chapa checkout initialization failed: ${message}`);
    }
    return { redirectUrl, providerRef: raw.data?.data?.meta?.ref_id ?? null };
  }

  const result = await lib.initiatePayment({
    provider: "telebirr",
    method: "telebirr",
    mode: "web",
    title: "Gro Bulla order",
    amount,
    reference: input.txRef,
    returnUrl,
  });
  if (!result.common.redirectUrl) {
    throw new Error("Telebirr checkout initialization failed: no payment URL returned");
  }
  return { redirectUrl: result.common.redirectUrl, providerRef: result.common.txId ?? null };
}
