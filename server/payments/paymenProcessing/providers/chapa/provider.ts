import { type PaymentMChapa_TeleBirr, type PaymentMChapa_Mpesa, type PaymentMChapa_Ebirr, type PaymentMChapa_CbeBirr } from "./methods";
import { PaymentProvider } from "../../core/abstractions";
import type {
  InitiateArgsFor,
  InitiateReturnFor,
  RefundArgsFor,
  RefundReturnFor,
  StatusArgsFor,
  StatusReturnFor,
  WebhookArgsFor,
  WebhookReturnFor,
} from "../../core/types";
import { getChapaTransactionStatus, initializeChapaTransaction } from "../../paymentsSDK/chapa/chapaUtil";
import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/lib/env";
import console from "node:console";

type ChapaMethod = PaymentMChapa_TeleBirr | PaymentMChapa_Mpesa | PaymentMChapa_Ebirr | PaymentMChapa_CbeBirr;

export class ProviderChapa extends PaymentProvider<
  "chapa",
  ChapaMethod
> {
  private readonly privateKey: string;
  constructor(options: {
    methods: readonly ChapaMethod[];
    privateKey: string;
  }) {
    super({
      key: "chapa",
      imageURL: "https://",
      Methods: options.methods,
      name: "Chapa",
    });
    this.privateKey = options.privateKey;
  }

  webhook(args: WebhookArgsFor<"chapa">): WebhookReturnFor<"chapa"> {
    // FINDING-002: never fall back to the API key (this.privateKey) for HMAC verification.
    // The API key is a bearer credential for outbound calls, not a webhook signing secret.
    // CHAPA_WEBHOOK_SECRET is now required in env.js — fail-closed if absent.
    const webhookSecret = env.CHAPA_WEBHOOK_SECRET;
    if (!webhookSecret) {
      console.error("[SECURITY][Chapa Webhook] CHAPA_WEBHOOK_SECRET is not configured — rejecting webhook to prevent unauthenticated payment fulfilment.");
      return { common: { provider: "chapa", event: "invalid_signature" }, raw: { headers: args.headers, body: args.body } } as WebhookReturnFor<"chapa">;
    }

    const secrets = [webhookSecret];
    const bodyStr = args.rawBody ?? JSON.stringify(args.body);

    // Generate expected hashes for all potential secrets
    const expectedHashes = secrets.map(secret => createHmac('sha256', secret).update(bodyStr).digest('hex'));

    const sigs = [
      args.headers['chapa-signature'] as string,
      args.headers['x-chapa-signature'] as string
    ].filter(Boolean);

    let isValid = false;
    let matchedSig = "";

    for (const sig of sigs) {
      if (!sig) continue;

      // Fallback: Chapa dashboard may send the raw webhook secret as the signature
      // value instead of an HMAC. Use timingSafeEqual to prevent timing oracles.
      // FINDING-003: replaced === with constant-time comparison.
      const rawSecret = env.CHAPA_WEBHOOK_SECRET;
      if (rawSecret) {
        try {
          const secretBuf = Buffer.from(rawSecret, "utf-8");
          const sigBuf = Buffer.from(sig, "utf-8");
          if (secretBuf.length === sigBuf.length && timingSafeEqual(secretBuf, sigBuf)) {
            isValid = true;
            matchedSig = sig;
            break;
          }
        } catch {
          // ignore — buffers of different lengths handled by length check above
        }
      }

      for (const expected of expectedHashes) {
        try {
          const expectedBuffer = Buffer.from(expected, 'hex');
          const sigBuffer = Buffer.from(sig, 'hex');
          if (expectedBuffer.length === sigBuffer.length && timingSafeEqual(expectedBuffer, sigBuffer)) {
            isValid = true;
            matchedSig = sig;
            break;
          }
        } catch (e) {
          // ignore invalid hex
        }
      }
      if (isValid) break;
    }

    if (!isValid) {
      console.warn("[Chapa Webhook] Signature mismatch — rejecting webhook");
      return { common: { provider: "chapa", event: "invalid_signature" }, raw: { headers: args.headers, body: args.body } } as WebhookReturnFor<"chapa">;
    }

    const event = (args.body as any)?.event || (args.body as any)?.type || "unknown";
    const txId = (args.body as any)?.tx_ref || (args.body as any)?.data?.tx_ref;
    return { common: { provider: "chapa", event, txId, status: (args.body as any)?.status }, raw: { headers: args.headers, body: args.body } } as WebhookReturnFor<"chapa">;
  }

  async initiatePayment(args: InitiateArgsFor<"chapa">): Promise<InitiateReturnFor<"chapa">> {
    // Use checkout API for web mode (returns checkout_url), charges API for USSD
    const useCheckout = true;

    function formatChapaPhone(phone: string | undefined): string {
      if (!phone) return "";
      let cleaned = phone.replace(/[^0-9]/g, "");
      if (cleaned.startsWith("251")) {
        cleaned = "0" + cleaned.substring(3);
      } else if (cleaned.length === 9 && !cleaned.startsWith("0")) {
        cleaned = "0" + cleaned;
      }
      // Chapa expects a valid Ethiopian mobile number: 10 digits starting with 09 or 07
      if (/^0[79]\d{8}$/.test(cleaned)) {
        return cleaned;
      }
      return "";
    }

    // Chapa's customization.title/description only accept letters, numbers,
    // hyphens, underscores, spaces, and dots — strip anything else. Title is
    // hard-capped at 16 chars, description at 50.
    function sanitizeChapaText(text: string): string {
      return text
        .replace(/[^\p{L}\p{N}\-_.\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    const res = await initializeChapaTransaction({
      amount: String(args.amount),
      currency: 'ETB',
      email: args.email ?? '',
      first_name: args.firstName ?? '',
      last_name: args.lastName ?? '',
      phone_number: formatChapaPhone(args.phone),
      tx_ref: args.reference,
      callback_url: args.callbackUrl ?? args.returnUrl ?? '',
      return_url: args.returnUrl ?? '',
      customization: {
        title: sanitizeChapaText(args.title ?? 'Payment').slice(0, 16),
        description: sanitizeChapaText(args.description ?? `Payment ${args.reference}`).slice(0, 50),
      },
    }, args.method, this.privateKey, useCheckout);

    // For checkout mode, the redirect URL is in data.checkout_url
    // For charges mode, there may be no redirect (USSD push notification)
    const redirect = (res as any)?.data?.checkout_url as string | undefined;
    const status = res.status === 'success' ? 'initiated' : 'failed';

    console.info('[Chapa Provider] Payment initiated', { status, hasRedirect: !!redirect });

    return {
      common: {
        provider: 'chapa',
        method: args.method,
        mode: args.mode,
        status,
        txId: args.reference,
        reference: (res.data as any)?.meta?.ref_id ?? args.reference,
        redirectUrl: redirect,
      },
      raw: {
        requestID: (res.data as any)?.requestID,
        checkout_url: redirect,
        data: res
      },
    } as InitiateReturnFor<'chapa'>;
  }

  async checkPaymentStatus(args: StatusArgsFor<"chapa">): Promise<StatusReturnFor<"chapa">> {
    const res = await getChapaTransactionStatus(args.txId, this.privateKey);


    const chapaStatus = String((res as any)?.data?.status || '').toLowerCase();

    let commonStatus: any = 'pending';
    switch (chapaStatus) {
      case 'success':
      case 'completed':
      case 'paid':
      case 'charge_success':
        commonStatus = 'success';
        break;
      case 'failed':
      case 'cancelled':
      case 'canceled':
      case 'expired':
      case 'reversed':
        commonStatus = 'failed';
        break;
      default:
        commonStatus = 'pending';
    }

    // If the verify call itself failed, keep it pending unless it's a hard failure
    if (res.status !== 'success' && commonStatus === 'pending') {
      // optionally: treat certain messages as failed
      const msg = (res as any)?.message || '';
      if (/expired|reversed|failed/i.test(msg)) {
        commonStatus = 'failed';
      }
    }

    return {
      common: {
        provider: 'chapa',
        method: args.method,
        mode: args.mode,
        txId: args.txId,
        status: commonStatus,
      },
      raw: {
        status: res.status,
        message: res.data?.status,
        data: res,
      },
    } as StatusReturnFor<'chapa'>;
  }

  async refund(args: RefundArgsFor<"chapa">): Promise<RefundReturnFor<"chapa">> {
    const { initiateChapaRefund } = await import("../../paymentsSDK/chapa/chapaUtil");

    const res = await initiateChapaRefund(args.txId, this.privateKey, {
      reason: "Admin initiated refund",
      amount: args.amount,
    });

    let status: "requested" | "processing" | "refunded" | "failed";
    let refundTxId: string | undefined;

    if (res.status === "success" && res.data) {
      refundTxId = res.data.ref_id;
      status =
        res.data.status === "refunded" ? "refunded" :
          res.data.status === "reversed" ? "refunded" :
            "processing"; // 'initiated' maps to processing
    } else {
      status = "failed";
    }

    return {
      common: { provider: "chapa", txId: args.txId, status, refundTxId },
      raw: { data: res },
    } as RefundReturnFor<"chapa">;
  }
}