import { PaymentInstance } from "./core/instance";
import { ProviderChapa } from "./providers/chapa/provider";
import { PaymentMChapa_TeleBirr, PaymentMChapa_Mpesa, PaymentMChapa_Ebirr, PaymentMChapa_CbeBirr } from "./providers/chapa/methods";
import { PaymentMode } from "./core/types";
import { ProviderTelebirr } from "./providers/telebirr/provider";
import { PaymentMTeleBirr_native } from "./providers/telebirr/methods";
import { env } from "@/lib/env";

// Ported from target-jobs (src/server/payments/paymenProcessing/index.ts).
// Gro changes: the Telebirr notify URL and dev mode come from env instead of
// being hard-coded.

let singleton: PaymentInstance | null = null;

export function getPaymentLib(): PaymentInstance {
  if (singleton) return singleton;

  const providers = [
    new ProviderChapa({
      privateKey: env.CHAPA_SECRET_KEY ?? "",
      methods: [
        new PaymentMChapa_TeleBirr([PaymentMode.ussd, PaymentMode.web]),
        new PaymentMChapa_Mpesa([PaymentMode.ussd, PaymentMode.web]),
        new PaymentMChapa_Ebirr([PaymentMode.ussd, PaymentMode.web]),
        new PaymentMChapa_CbeBirr([PaymentMode.ussd, PaymentMode.web]),
      ],
    }),
    new ProviderTelebirr({
      config: {
        devMode: env.TELEBIRR_DEV_MODE,
        privateKey: env.TELEBIRR_PRIVATE_KEY_PEM ?? "",
        notifyUrl: `${env.APP_URL}/api/webhooks/telebirr`,
        appKey: env.Fabric_App_ID ?? "",
        appSecret: env.App_Secret ?? "",
        merchantAppId: env.Merchant_AppId ?? "",
        merchantCode: env.Short_Code ?? "",
        // Required: incoming Telebirr webhooks are rejected without it.
        webhookPublicKey: env.TELEBIRR_WEBHOOK_PUBLIC_KEY,
      },
      methods: [new PaymentMTeleBirr_native([PaymentMode.web])],
    }),
  ] as const;

  singleton = new PaymentInstance({ paymentProviders: providers });
  return singleton;
}

export * from "./core/instance";
export * from "./core/types";
export * from "./core/abstractions";
