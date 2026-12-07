// Removed unused import to avoid typecheck noise
// import {payment} from "../db/payment.schema";

// Core provider/method/mode enums kept for internal keys
import type { ChapaResponse } from "../paymentsSDK/chapa/chapaWebhookTypes";
import type { CreateUrlResponse, PreOrderResponse } from "../paymentsSDK/telebirr";

export enum PaymentMethodKey {
    telebirr = "telebirr",
    mpesa = "mpesa",
    ebirr = "ebirr",
    cbebirr = "cbebirr",
}

export enum PaymentMode {
    ussd = "ussd",
    inApp = "inApp",
    web = "web",
    scan_otp = "scan_otp",
}

// Public API keys as string literal types to make object-literal calls ergonomic
export type ProviderKey = "chapa" | "santim" | "telebirr" | "mpesa_native" | "ebirr_native" | "cbebirr_native";
export type MethodKey = "telebirr" | "mpesa" | "ebirr" | "cbebirr";
// For public calls, allow simple string literal modes instead of enum members
export type ModeKey = "ussd" | "inApp" | "web" | "scan_otp";

// Normalized/common return shapes across all providers
export interface CommonInitiateResult {
    provider: ProviderKey;
    method: MethodKey;
    mode: ModeKey;
    status: "initiated" | "pending" | "requires_action" | "failed";
    txId: string;
    reference?: string;
    redirectUrl?: string;
}

export interface CommonStatusResult {
    provider: ProviderKey;
    method: MethodKey;
    mode: ModeKey;
    txId: string;
    status: "pending" | "success" | "failed" | "refunded" | "unknown";
}

export interface CommonRefundResult {
    provider: ProviderKey;
    txId: string;
    status: "requested" | "processing" | "refunded" | "failed";
    refundTxId?: string;
}

export interface CommonWebhookResult {
    provider: ProviderKey;
    event: string;
    txId?: string;
    status?: string;
}

// Provider-specific raw payload types (placeholder shapes for now)
export type RawInitiateResultByProvider = {
    chapa: {
        requestID: string,
        checkout_url?: string;
        data?: ChapaResponse
    };
    telebirr: { data: string; payload: PreOrderResponse };
    //telebirrWeb: { url?: string; payload?: PreOrderResponse };
    santim: { data?: unknown };
};

export type RawStatusResultByProvider = {
    chapa: { data?: ChapaResponse };
    telebirr: { data?: unknown };
    santim: { data?: unknown };
};

export type RawRefundResultByProvider = {
    chapa: { data?: unknown };
    telebirr: { data?: unknown };
    santim: { data?: unknown };
};

export type RawWebhookResultByProvider = {
    chapa: { headers: Record<string, string | string[] | undefined>; body: unknown };
    telebirr: { headers: Record<string, string | string[] | undefined>; body: unknown };
    santim: { headers: Record<string, string | string[] | undefined>; body: unknown };
};

// Per-provider request param types
export type InitiateArgs =
    | ({ provider: "chapa"; method: Extract<MethodKey, "telebirr" | "mpesa" | "ebirr" | "cbebirr">; mode: Extract<ModeKey, "ussd" | "web"> } & {
        amount: number;
        phone: string;
        email?: string;
        firstName?: string;
        lastName?: string;
        currency?: string;
        reference: string;
        returnUrl?: string;
        callbackUrl?: string;
        title?: string;
        description?: string;
    })
    | ({ provider: "telebirr"; method: "telebirr"; mode: Extract<ModeKey, "inApp" | "scan_otp" | "ussd"> } & {
        amount: number;
        phone: string;
        reference: string;
        returnUrl?: string;
        notifyUrl?: string;
    })
    | ({ provider: "telebirr"; method: "telebirr"; mode: Extract<ModeKey, "web"> } & {
        title?: string;
        amount: number;
        reference: string;
        returnUrl?: string;
        notifyUrl?: string;
    })
    | ({ provider: "santim"; method: "telebirr"; mode: Extract<ModeKey, "inApp"> } & {
        amount: number;
        note?: string;
    });

export type StatusArgs =
    | ({ provider: "chapa"; method: Extract<MethodKey, "telebirr" | "mpesa" | "ebirr" | "cbebirr">; mode: Extract<ModeKey, "ussd" | "web"> } & { txId: string; })
    | ({ provider: "telebirr"; method: "telebirr"; mode: Extract<ModeKey, "inApp" | "web" | "scan_otp" | "ussd"> } & { txId: string })
    | ({ provider: "santim"; method: "telebirr"; mode: Extract<ModeKey, "inApp"> } & { txId: string });

export type RefundArgs =
    | ({ provider: "chapa"; method: "telebirr"; mode: Extract<ModeKey, "ussd" | "web"> } & { txId: string; amount?: number })
    | ({ provider: "telebirr"; method: "telebirr"; mode: Extract<ModeKey, "inApp" | "web" | "scan_otp" | "ussd"> } & { txId: string; amount?: number })
    | ({ provider: "santim"; method: "telebirr"; mode: Extract<ModeKey, "inApp"> } & { txId: string; amount?: number });

export type WebhookArgs =
    | ({ provider: "chapa" } & { headers: Record<string, string | string[] | undefined>; body: unknown; rawBody?: string })
    | ({ provider: "telebirr" } & { headers: Record<string, string | string[] | undefined>; body: unknown; rawBody?: string })
    | ({ provider: "santim" } & { headers: Record<string, string | string[] | undefined>; body: unknown; rawBody?: string });

// Per-provider returns combining common + raw
export type InitiateReturn =
    | { common: CommonInitiateResult & { provider: "chapa" }; raw: RawInitiateResultByProvider["chapa"] }
    | { common: CommonInitiateResult & { provider: "telebirr" }; raw: RawInitiateResultByProvider["telebirr"] }
    //| { common: CommonInitiateResult & { provider: "telebirr" }; raw: RawInitiateResultByProvider["telebirrWeb"] }
    | { common: CommonInitiateResult & { provider: "santim" }; raw: RawInitiateResultByProvider["santim"] };

export type StatusReturn =
    | { common: CommonStatusResult & { provider: "chapa" }; raw: RawStatusResultByProvider["chapa"] }
    | { common: CommonStatusResult & { provider: "telebirr" }; raw: RawStatusResultByProvider["telebirr"] }
    | { common: CommonStatusResult & { provider: "santim" }; raw: RawStatusResultByProvider["santim"] };

export type RefundReturn =
    | { common: CommonRefundResult & { provider: "chapa" }; raw: RawRefundResultByProvider["chapa"] }
    | { common: CommonRefundResult & { provider: "telebirr" }; raw: RawRefundResultByProvider["telebirr"] }
    | { common: CommonRefundResult & { provider: "santim" }; raw: RawRefundResultByProvider["santim"] };

export type WebhookReturn =
    | { common: CommonWebhookResult & { provider: "chapa" }; raw: RawWebhookResultByProvider["chapa"] }
    | { common: CommonWebhookResult & { provider: "telebirr" }; raw: RawWebhookResultByProvider["telebirr"] }
    | { common: CommonWebhookResult & { provider: "santim" }; raw: RawWebhookResultByProvider["santim"] };

// Helper selector types by provider
export type InitiateArgsFor<P extends ProviderKey> = Extract<InitiateArgs, { provider: P }>;
export type InitiateReturnFor<P extends ProviderKey> = Extract<InitiateReturn, { common: { provider: P } }>;
export type StatusArgsFor<P extends ProviderKey> = Extract<StatusArgs, { provider: P }>;
export type StatusReturnFor<P extends ProviderKey> = Extract<StatusReturn, { common: { provider: P } }>;
export type RefundArgsFor<P extends ProviderKey> = Extract<RefundArgs, { provider: P }>;
export type RefundReturnFor<P extends ProviderKey> = Extract<RefundReturn, { common: { provider: P } }>;
export type WebhookArgsFor<P extends ProviderKey> = Extract<WebhookArgs, { provider: P }>;
export type WebhookReturnFor<P extends ProviderKey> = Extract<WebhookReturn, { common: { provider: P } }>;

// Update AllowedCombos to reflect provider key change and keep for light checks where needed
export type AllowedCombos =
    | { provider: "chapa"; method: Extract<MethodKey, "telebirr" | "mpesa" | "ebirr" | "cbebirr">; mode: Extract<ModeKey, "ussd" | "web"> }
    | { provider: "santim"; method: "telebirr"; mode: Extract<ModeKey, "inApp"> }
    | { provider: "telebirr"; method: "telebirr"; mode: Extract<ModeKey, "inApp" | "web" | "scan_otp" | "ussd"> };

// Narrowed helper types
export type AllowedForProvider<P extends ProviderKey> = Extract<AllowedCombos, { provider: P }>;
