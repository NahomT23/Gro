// Shared types and interfaces for Telebirr integration

export interface FabricTokenResponse {
  token?: string;          // modern field
  access_token?: string;   // alternative naming
  effectiveDate?: string;
  expirationDate?: string;
  expires_in?: number;
  [key: string]: unknown;
}

export interface ApplyFabricTokenOptions {
  endpoint?: string;
  appKey?: string;
  appSecret?: string;
  allowInsecureTls?: boolean;
  timeoutMs?: number;
  forceNoFallback?: boolean; // disable insecure retry
}

export interface PreOrderBizContent {
  notify_url: string;
  appid: string;
  merch_code: string;
  merch_order_id: string;
  trade_type: string;          // e.g. "Checkout"
  title: string;
  total_amount: number | string;
  trans_currency: string;      // e.g. "ETB"
  timeout_express: string;     // e.g. "120m"
  business_type?: string;       // e.g. "BuyGoods"
  payee_identifier?: string;
  payee_identifier_type?: string; // e.g. "04"
  payee_type?: string;            // e.g. "5000"
  redirect_url?: string;
  callback_info?: string;
  [k: string]: unknown;
}

export interface PreOrderRequestUnsigned {
  timestamp: string;
  nonce_str: string;
  method: "payment.preorder";
  version: "1.0";
  biz_content: PreOrderBizContent;
}

export interface PreOrderRequest extends PreOrderRequestUnsigned {
  sign: string;
  sign_type: "SHA256WithRSA" | "SHA256withRSAandMGF1";
}

export interface PreOrderResponseBizContent {
  merch_order_id: string;
  prepay_id?: string;
  receiveCode?: string;
  [k: string]: unknown;
}

export interface PreOrderResponse {
  result: string; // e.g., "SUCCESS"
  code: string;   // e.g., "0"
  msg: string;    // e.g., "Success"
  nonce_str: string;
  sign: string;   // signature of the response
  sign_type: "SHA256WithRSA" | "SHA256withRSAandMGF1" | string;
  biz_content: PreOrderResponseBizContent;
  [k: string]: unknown;
}

export interface CreateOrderParams {
  reference: string;

  title: string;
  amount: number | string;
  notifyUrl: string;
  redirectUrl?: string;
  callbackInfo?: string;

  // Merchant identifiers (fallback to env if not provided)
  merchantAppId?: string; // TELEBIRR_MERCHANT_APP_ID
  merchantCode: string;  // TELEBIRR_MERCHANT_CODE

  // Optional overrides
  tradeType?: string;       // default "Checkout"
  currency?: string;        // default "ETB"
  businessType?: string;    // default "BuyGoods"
  timeoutExpress?: string;  // default "120m"
  signType?: "SHA256WithRSA" | "SHA256withRSAandMGF1"; // default handled by client

  privateKeyPem?: string;
  privateKeyPassphrase?: string;

  // Networking options (optional)
  allowInsecureTls?: boolean;
  timeoutMs?: number;
  forceNoFallback?: boolean;

  // Endpoint/app key overrides (fallback to env)
  endpoint?: string; // TELEBIRR_TOKEN_ENDPOINT or BaseURL
  appKey?: string;   // TELEBIRR_APP_KEY or Fabric_App_ID
}

export interface TelebirrClientOptions {
  devMode?: boolean;
  endpoint?: string;
  notifyUrl: string;

  privateKey:string;
  appKey: string;
  appSecret: string;
  merchantAppId: string;
  merchantCode: string;

  /**
   * Telebirr's RSA public key (PEM format) used to verify incoming webhook
   * signatures.  When set, any webhook whose signature cannot be verified is
   * rejected with event "invalid_signature".  Configure via the
   * TELEBIRR_WEBHOOK_PUBLIC_KEY environment variable.
   *
   * SECURITY: This field MUST be set in production to prevent forged webhooks.
   */
  webhookPublicKey?: string;

  /** Optional proxy endpoint to forward all Telebirr requests through */
  proxyUrl?: string;
  /** Optional shared secret to authenticate with the proxy (sent as x-forward-secret) */
  proxySecret?: string;

  allowInsecureTls?: boolean;
  timeoutMs?: number;
  forceNoFallback?: boolean;
}

// OTP (web) flow
export interface SendOtpCookies {
  JSESSIONID: string;
  pay_token: string; // e.g. "Checkout:..."
  prepay_id: string;
  /** Defaults to en_US if not provided */
  "u-locale"?: string;
}

export interface SendOtpParams {
  /** MSISDN like 09xxxxxxxx */
  msisdn: string;
  /** Base endpoint, e.g. https://developerportal.ethiotelebirr.et:38443 */
  endpoint?: string;
  /** Required cookies for Telebirr web OTP */
  cookies: SendOtpCookies | string; // allow passing full Cookie header string too
  /** Networking options (optional) */
  allowInsecureTls?: boolean;
  timeoutMs?: number;
  forceNoFallback?: boolean;
}

export interface SendOtpResponse {
  code?: string | number;
  msg?: string;
  result?: string;
  [k: string]: unknown;
}

export type CreateUrlResponse = {
  url: string;
  data: PreOrderResponse,
};

// Query Order (payment.queryorder) response types
export interface QueryOrderBizContent {
  merch_order_id: string;
  order_status: string; // e.g. PAY_SUCCESS, PAY_FAILED, WAIT_PAY, etc.
  trade_status?: string; // some docs use trade_status for status field
  payment_order_id: string;
  trans_time: string;
  trans_currency: string; // e.g. ETB
  total_amount: string;
  trans_id?: string;
  [k: string]: unknown;
}

export interface QueryOrderResponse {
  result: string; // SUCCESS or FAIL
  code: string;   // "0" on success, others are business error codes
  msg: string;
  nonce_str: string;
  sign: string;
  sign_type: "SHA256WithRSA" | string;
  biz_content?: QueryOrderBizContent;
  [k: string]: unknown;
}

export interface NormalizedPaymentStatus {
  /** Original Telebirr response */
  raw: QueryOrderResponse;
  /** Merchant order id we queried */
  merchOrderId: string | null;
  /** One of Telebirr trade/order status values when available */
  status: string | null;
  /** True when Telebirr explicitly indicates success */
  isPaid: boolean;
  /** Amount and currency when available */
  amount?: {
    total: string;
    currency: string;
  } | null;
  /** Telebirr payment_order_id when available */
  gatewayOrderId?: string | null;
}

// Refund (payment.refund) types
export interface RefundBizContent {
  appid: string;
  merch_code: string;
  merch_order_id: string;     // original merchant order id
  refund_request_no: string;  // unique refund request no or original trans ID
  refund_reason?: string;
  actual_amount: string;      // refund amount <= original amount
  trans_currency: string;     // e.g. ETB
  [k: string]: unknown;
}

export interface RefundRequestUnsigned {
  timestamp: string;
  nonce_str: string;
  method: "payment.refund";
  version: "1.0";
  biz_content: RefundBizContent;
}

export interface RefundRequest extends RefundRequestUnsigned {
  sign: string;
  sign_type: "SHA256WithRSA" | "SHA256withRSAandMGF1";
}

export interface RefundResponseBizContent {
  merch_code: string;
  merch_order_id: string;
  trans_order_id: string;
  refund_order_id: string;
  refund_amount: string;
  refund_currency: string;
  refund_status: string; // REFUND_SUCCESS, REFUNDING, REFUND_FAILED, REFUND_DUPLICATED
  refund_time?: string;
  [k: string]: unknown;
}

export interface RefundResponse {
  result: string; // SUCCESS or FAIL
  code: string;   // 0 for success
  msg: string;
  nonce_str: string;
  sign: string;
  sign_type: "SHA256WithRSA" | string;
  biz_content?: RefundResponseBizContent;
  [k: string]: unknown;
}

export interface NormalizedRefundStatus {
  raw: RefundResponse;
  merchOrderId: string | null;
  refundStatus: string | null;
  isRefunded: boolean;
  amount?: {
    total: string;
    currency: string;
  } | null;
  refundOrderId?: string | null;
}
