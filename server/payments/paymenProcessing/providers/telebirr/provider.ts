import { PaymentMTeleBirr_native } from "./methods";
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
import { TelebirrClient } from "../../paymentsSDK/telebirr";
import type { TelebirrClientOptions } from "../../paymentsSDK/telebirr";
import console from "node:console";

export class ProviderTelebirr extends PaymentProvider<"telebirr", PaymentMTeleBirr_native> {
  private client: TelebirrClient;
  private readonly telebirrConfig: TelebirrClientOptions;

  constructor(options: { methods: readonly PaymentMTeleBirr_native[]; config: TelebirrClientOptions }) {
    super({
      key: "telebirr",
      imageURL: "https://",
      Methods: options.methods,
      name: "Telebirr",
    });
    this.telebirrConfig = options.config;
    this.client = new TelebirrClient(this.telebirrConfig)
  }


  webhook(args: WebhookArgsFor<"telebirr">): WebhookReturnFor<"telebirr"> {
    // ─── Signature Verification ───────────────────────────────────────────────
    // Telebirr signs webhook payloads with their RSA private key.
    // We verify using their public key (TELEBIRR_WEBHOOK_PUBLIC_KEY env var →
    // telebirrConfig.webhookPublicKey).  When the key is present, a failed
    // verification immediately rejects the webhook.  When the key has not yet
    // been configured we log a loud warning and continue processing so that
    // existing deployments are not broken — but this MUST be resolved before
    // going to production (see SECURITY FINDING-005).
    const webhookPublicKey = (this.telebirrConfig as any).webhookPublicKey as string | undefined;

    // FINDING-002: fail-closed — if the public key is absent we must NOT
    // process the webhook. Any caller could forge a "Completed" payload and
    // activate memberships/registrations without paying.
    if (!webhookPublicKey) {
      console.error(
        "[SECURITY][Telebirr Webhook] TELEBIRR_WEBHOOK_PUBLIC_KEY is not configured. " +
        "Rejecting webhook to prevent unauthenticated payment fulfilment. " +
        "Set this env var in production."
      );
      return {
        common: { provider: "telebirr", event: "invalid_signature" },
        raw: { headers: args.headers, body: args.body },
      } as WebhookReturnFor<"telebirr">;
    }

    const isValid = this.client.verifyWebhookSignature(args.body, webhookPublicKey, "");
    if (!isValid) {
      console.warn("[Telebirr Webhook] RSA signature verification FAILED — rejecting payload");
      return {
        common: { provider: "telebirr", event: "invalid_signature" },
        raw: { headers: args.headers, body: args.body },
      } as WebhookReturnFor<"telebirr">;
    }

    // Extract fields from Telebirr webhook body
    const body = args.body as Record<string, unknown>;
    const tradeStatus = (body.trade_status as string) ?? "";
    const txRef = (body.merch_order_id as string) ?? undefined;

    // Map Telebirr trade_status to normalized event + status
    // Telebirr sends trade_status: "Completed" on successful payment
    const event =
      tradeStatus === "Completed" ? "charge.success" :
      tradeStatus === "Failed" ? "charge.failed" :
      tradeStatus === "Closed" ? "charge.closed" :
      "unknown";

    const status =
      tradeStatus === "Completed" ? "success" :
      tradeStatus === "Failed" ? "failed" :
      tradeStatus === "Closed" ? "failed" :
      undefined;

    return {
      common: { provider: "telebirr", event, txId: txRef, status },
      raw: { headers: args.headers, body: args.body }
    };
  }

  async initiatePayment(args: InitiateArgsFor<"telebirr">): Promise<InitiateReturnFor<"telebirr">> {
    const notifyUrl = this.telebirrConfig.notifyUrl;

    if (args.mode == "inApp") {
      await this.client.inappCreateOrder({
        notifyUrl,
        reference: args.reference,
        title: "Payment",
        amount: args.amount,
        currency: "ETB",
        merchantCode: this.telebirrConfig.merchantCode,
      });
    }

    const res = await this.client.createPaymentUrl({
      reference: args.reference,
      notifyUrl,
      // Gro: pass the order title and return URL through (target-jobs hard-coded "Payment").
      title: ("title" in args && args.title) || "Payment",
      redirectUrl: args.returnUrl,
      amount: args.amount,
      currency: "ETB",
      merchantCode: this.telebirrConfig.merchantCode,
      tradeType: args.mode === "web" ? "Checkout" : args.mode == "inApp" ? "Cross-App" : args.mode == "scan_otp" ? "Checkout" : "Checkout",
    });

    console.info("[Telebirr] Payment initiated", { mode: args.mode, hasUrl: !!res.url });

    return {
      common: {
        provider: "telebirr",
        method: "telebirr",
        mode: args.mode,
        status: "initiated",
        txId: res.data.biz_content.prepay_id, // actual txId can be resolved post-payment via webhook/status
        redirectUrl: res.url,
      },
      raw: {
        data: res.url,
        payload: res.data
      },
    } as InitiateReturnFor<"telebirr">;
  }

  async checkPaymentStatus(args: StatusArgsFor<"telebirr">): Promise<StatusReturnFor<"telebirr">> {
    const status = await this.client.checkPaymentStatus(args.txId);

    // Map Telebirr order/refund status strings to our normalized CommonStatusResult.status union
    // Telebirr docs:
    // PAY_SUCCESS: Payment success
    // PAY_FAILED: The order already expired or payment failed.
    // WAIT_PAY: Waiting for Payment.
    // ORDER_CLOSED: pre order and then the order closed.
    // PAYING: the order waiting wallet notify to refresh status.
    // ACCEPTED: Refund Accepted.
    // REFUNDING: Refund in Progress.
    // REFUND_SUCCESS: Refund Successful
    // REFUND_FAILED: Refund Failed
    const teleStatus = status.status ?? null;
    const commonStatus: "pending" | "success" | "failed" | "refunded" | "unknown" =
      teleStatus === "PAY_SUCCESS" ? "success" :
        teleStatus === "PAY_FAILED" ? "failed" :
          teleStatus === "WAIT_PAY" ? "pending" :
            teleStatus === "ORDER_CLOSED" ? "failed" :
              teleStatus === "PAYING" ? "pending" :
                teleStatus === "ACCEPTED" ? "pending" :
                  teleStatus === "REFUNDING" ? "refunded" : // treated as already handled by refund flow
                    teleStatus === "REFUND_SUCCESS" ? "refunded" :
                      teleStatus === "REFUND_FAILED" ? "failed" :
                        "unknown";

    return {
      common: {
        provider: "telebirr",
        method: "telebirr",
        mode: args.mode,
        txId: args.txId,
        status: commonStatus,
      },
      raw: { data: status.raw },
    };
  }

  async refund(args: RefundArgsFor<"telebirr">): Promise<RefundReturnFor<"telebirr">> {
    const res = await this.client.refundOrder(
      args.txId, "", args.amount ?? "",
    );

    // Map Telebirr refund statuses to our normalized CommonRefundResult.status type
    const status: "requested" | "processing" | "failed" | "refunded" =
      res.refundStatus === "REFUND_SUCCESS" ? "refunded" :
        res.refundStatus === "REFUNDING" ? "processing" :
          res.refundStatus === "REFUND_FAILED" ? "failed" :
            "requested";

    return {
      common: {
        provider: "telebirr",
        txId: args.txId,
        status,
      },
      raw: { data: res.raw },
    };
  }
}