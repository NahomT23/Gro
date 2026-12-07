import axios from "axios";
import type { AxiosError } from "axios";
import https from "node:https";
import process from "node:process";
import { createNonceStr, createTimeStamp, createCheckoutUrl } from "./utils";
import { isCertVerificationError, normalizeAxiosError, TelebirrError } from "./errors";
import type {
    FabricTokenResponse,
    ApplyFabricTokenOptions,
    PreOrderRequestUnsigned,
    PreOrderRequest,
    PreOrderResponse,
    CreateOrderParams,
    TelebirrClientOptions,
    SendOtpParams,
    SendOtpResponse,
    CreateUrlResponse,
    QueryOrderResponse,
    NormalizedPaymentStatus,
    RefundRequestUnsigned,
    RefundRequest,
    RefundResponse,
    NormalizedRefundStatus,
} from "./types";
import console from "node:console";
import { buildSignOriginStr, signRequestObject, verifyWebhookSignaturePayload } from "./signing";
import crypto from "node:crypto";

interface ForwardOrDirectArgs<T> {
    targetUrl: string;
    payload: any;
    timeout: number;
    httpsAgent?: https.Agent;
    validateStatus?: (status: number) => boolean;
    headers?: Record<string, string>;
    proxyUrl?: string;
    /** Optional shared secret to authenticate with the proxy */
    proxySecret?: string;
}

async function postViaProxyOrDirect<T = any>({
    targetUrl,
    payload,
    timeout,
    httpsAgent,
    validateStatus,
    headers = {},
    proxyUrl,
    proxySecret,
}: ForwardOrDirectArgs<T>): Promise<import("axios").AxiosResponse<T>> {
    if (!proxyUrl) {
        // Direct call to Telebirr
        return axios.post<T>(targetUrl, payload, {
            headers,
            httpsAgent,
            maxBodyLength: Infinity,
            timeout,
            validateStatus,
        });
    }

    // Call the proxy, sending targetUrl and data in the body
    const proxyHeaders: Record<string, string> = {
        ...headers,
    };
    if (proxySecret) {
        proxyHeaders["x-forward-secret"] = proxySecret;
    }

    console.log(proxyUrl)
    return axios.post<T>(proxyUrl, { targetUrl, data: payload }, {
        headers: proxyHeaders,
        // Proxy is typically HTTPS too; keep agent/timeout behavior consistent
        httpsAgent,
        maxBodyLength: Infinity,
        timeout,
        validateStatus,
    });
}

interface DoTokenRequestArgs {
    endpoint: string;
    appKey: string;
    appSecret: string;
    timeout: number;
    agent?: https.Agent;
    proxyUrl?: string;
    proxySecret?: string;
}

async function doTokenRequest({ endpoint, appKey, appSecret, timeout, agent, proxyUrl, proxySecret }: DoTokenRequestArgs): Promise<FabricTokenResponse> {
    const targetUrl = endpoint + "/payment/v1/token";
    try {
        const response = await postViaProxyOrDirect<FabricTokenResponse>({
            targetUrl,
            payload: { appSecret },
            timeout,
            httpsAgent: agent,
            validateStatus: (s) => s >= 200 && s < 300,
            headers: {
                "X-APP-Key": appKey,
                "Content-Type": "application/json",
            },
            proxyUrl,
            proxySecret,
        });
        return response.data;
    } catch (err) {
        if (axios.isAxiosError(err)) {
            const axErr = err as AxiosError<any>;
            const status = axErr.response?.status;
            const statusText = axErr.response?.statusText;
            const data = axErr.response?.data;
            const isCertErr = isCertVerificationError(err);
            const meta = isCertErr ? "TLS_CERT_ERROR" : "HTTP_ERROR";
            const msg = `Token request failed [${meta}]${status ? ` (${status}${statusText ? ` ${statusText}` : ""})` : ""}`;
            throw new TelebirrError(
                `${msg}: ${typeof data === "string" ? data : JSON.stringify(data)} | Original: ${axErr.message}`,
                { code: isCertErr ? "TLS_CERT_ERROR" : "HTTP_ERROR", status, data, cause: err }
            );
        }
        throw err;
    }
}

export class TelebirrClient {
    endpoint: string;
    appKey: string;
    appSecret: string;
    merchantAppId: string;
    merchantCode: string;
    allowInsecureTls?: boolean;
    timeoutMs?: number;
    forceNoFallback?: boolean;
    privateKey: string;
    /** Optional proxy endpoint to forward all Telebirr requests through */
    proxyUrl?: string;
    /** Optional shared secret used as x-forward-secret when calling the proxy */
    proxySecret?: string;
    /** Public key used to verify Telebirr webhook signatures */
    publicKey?: string;

    constructor(opts: TelebirrClientOptions) {
        // Initialize from provided options or environment variables
        this.endpoint = opts.endpoint ?? (opts.devMode === true ? "https://developerportal.ethiotelebirr.et:38443/" : "https://superapp.ethiomobilemoney.et:38443/");

        this.appKey = opts.appKey;
        this.appSecret = opts.appSecret;
        this.merchantAppId = opts.merchantAppId;
        this.merchantCode = opts.merchantCode;
        this.privateKey = opts.privateKey;
        this.proxyUrl = opts.proxyUrl;
        this.proxySecret = opts.proxySecret;
        this.publicKey = (opts as any).publicKey; // allow wiring in from options without breaking type

        this.allowInsecureTls = opts.allowInsecureTls ?? (opts.devMode === true);
        this.timeoutMs = opts.timeoutMs;
        this.forceNoFallback = opts.forceNoFallback;
    }

    async applyFabricToken(opts: ApplyFabricTokenOptions = {}): Promise<FabricTokenResponse> {
        const baseEndpoint = `${this.endpoint}apiaccess/payment/gateway`;
        const endpoint = opts.endpoint || baseEndpoint;
        const appKey = opts.appKey || this.appKey || "";
        const appSecret = opts.appSecret || this.appSecret || "";

        if (!endpoint) throw new TelebirrError("TELEBIRR_TOKEN_ENDPOINT (or BaseURL) not set and no endpoint provided", { code: "CONFIG_ERROR" });
        if (!appKey) throw new TelebirrError("TELEBIRR_APP_KEY (or Fabric_App_ID) not set and no appKey provided", { code: "CONFIG_ERROR" });
        if (!appSecret) throw new TelebirrError("TELEBIRR_APP_SECRET (or App_Secret) not set and no appSecret provided", { code: "CONFIG_ERROR" });

        const timeout = opts.timeoutMs ?? this.timeoutMs ?? 10_000;
        const explicitInsecure = (opts.allowInsecureTls === true) || (this.allowInsecureTls === true);

        try {
            return await doTokenRequest({
                endpoint,
                appKey,
                appSecret,
                timeout,
                agent: new https.Agent({ rejectUnauthorized: false }),
                proxyUrl: this.proxyUrl,
                proxySecret: this.proxySecret,
            });
        } catch (err) {
            if (explicitInsecure || opts.forceNoFallback || this.forceNoFallback) throw err;
            if (isCertVerificationError(err)) {
                console.warn(`[telebirr] Certificate verification failed. Retrying insecurely (NOT for production). Endpoint=${endpoint}`);
                return await doTokenRequest({
                    endpoint,
                    appKey,
                    appSecret,
                    timeout,
                    agent: new https.Agent({ rejectUnauthorized: false }),
                    proxyUrl: this.proxyUrl,
                    proxySecret: this.proxySecret,
                });
            }
            throw err;
        }
    }

    async createOrder(params: CreateOrderParams): Promise<PreOrderResponse> {
        const resp = await this.createOrderRaw(params);
        const prepayId = resp?.biz_content?.prepay_id;
        if (!prepayId) throw new TelebirrError(`No prepay_id in response: ${JSON.stringify(resp)}`, { code: "SDK_ERROR", data: resp });
        return resp;
    }

    async createOrderRaw(params: CreateOrderParams): Promise<PreOrderResponse> {
        const endpoint = `${this.endpoint}apiaccess/payment/gateway`;
        const appKey = params.appKey || this.appKey || "";
        const merchantAppId = params.merchantAppId || this.merchantAppId || "";
        const merchantCode = params.merchantCode || this.merchantCode;

        if (!endpoint) throw new TelebirrError("Missing base endpoint. Set TELEBIRR_TOKEN_ENDPOINT or BaseURL or pass params.endpoint", { code: "CONFIG_ERROR" });
        if (!appKey) throw new TelebirrError("Missing app key. Set TELEBIRR_APP_KEY or Fabric_App_ID or pass params.appKey", { code: "CONFIG_ERROR" });
        if (!merchantAppId) throw new TelebirrError("Missing merchant app id. Set TELEBIRR_MERCHANT_APP_ID or pass params.merchantAppId", { code: "CONFIG_ERROR" });
        if (!merchantCode) throw new TelebirrError("Missing merchant code. Set TELEBIRR_MERCHANT_CODE or pass params.merchantCode", { code: "CONFIG_ERROR" });

        const tokenResp = await this.applyFabricToken({
            endpoint,
            allowInsecureTls: params.allowInsecureTls ?? this.allowInsecureTls,
            timeoutMs: params.timeoutMs ?? this.timeoutMs,
            forceNoFallback: params.forceNoFallback ?? this.forceNoFallback,
            appKey: this.appKey,
            appSecret: this.appSecret,
        });
        const fabricToken = tokenResp.token || tokenResp.access_token;
        if (!fabricToken) throw new TelebirrError(
            `No fabric token returned from applyFabricToken. Telebirr responded with: ${JSON.stringify(tokenResp)}`,
            { code: "SDK_ERROR", data: tokenResp }
        );

        const explicitInsecure = (params.allowInsecureTls === true) || (this.allowInsecureTls === true);

        const unsigned: PreOrderRequestUnsigned = {
            timestamp: createTimeStamp(),
            nonce_str: createNonceStr(),
            method: "payment.preorder",
            version: "1.0",
            biz_content: {
                notify_url: params.notifyUrl,
                appid: merchantAppId,
                merch_code: merchantCode,
                merch_order_id: params.reference,
                trade_type: params.tradeType ?? "Checkout",
                title: params.title,
                total_amount: params.amount.toString(),
                trans_currency: params.currency ?? "ETB",
                timeout_express: params.timeoutExpress ?? "120m",
                //business_type: params.businessType ?? "BuyGoods",
                //payee_identifier: merchantCode,
                //payee_identifier_type: "04",
                //payee_type: "5000",
                // Gro: re-enabled so the payer is sent back to /order/return.
                redirect_url: params.redirectUrl,
                //callback_info: params.callbackInfo,
            },
        };

        const reqObject: PreOrderRequest = {
            ...unsigned,
            sign: signRequestObject(unsigned, this.privateKey),
            sign_type: "SHA256WithRSA",
        };

        const timeout = params.timeoutMs ?? this.timeoutMs ?? 10_000;
        const targetUrl = `${endpoint}/payment/v1/merchant/preOrder`;

        try {
            const { data } = await postViaProxyOrDirect<PreOrderResponse>({
                targetUrl,
                payload: reqObject,
                timeout,
                httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                validateStatus: (s) => s >= 200 && s < 300,
                headers: {
                    "Content-Type": "application/json",
                    "X-APP-Key": appKey,
                    Authorization: fabricToken,
                },
                proxyUrl: this.proxyUrl,
                proxySecret: this.proxySecret,
            });
            return data;
        } catch (err) {
            if (explicitInsecure || params.forceNoFallback || this.forceNoFallback) throw normalizeAxiosError(err, "preorder");
            if (isCertVerificationError(err)) {
                console.warn("[telebirr] Certificate verification failed. Retrying preorder insecurely (NOT for production).");
                const { data } = await postViaProxyOrDirect<PreOrderResponse>({
                    targetUrl,
                    payload: reqObject,
                    timeout,
                    httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                    validateStatus: (s) => s >= 200 && s < 300,
                    headers: {
                        "Content-Type": "application/json",
                        "X-APP-Key": appKey,
                        Authorization: fabricToken,
                    },
                    proxyUrl: this.proxyUrl,
                    proxySecret: this.proxySecret,
                });
                return data;
            }
            throw normalizeAxiosError(err, "preorder");
        }
    }

    async createPaymentUrl(params: CreateOrderParams & { cashierBaseUrl?: string }): Promise<CreateUrlResponse> {
        const resp = await this.createOrder(params);
        const prepayId = resp?.biz_content?.prepay_id;
        if (!prepayId) throw new TelebirrError("No prepay_id returned in Telebirr response", { code: "SDK_ERROR", data: resp });
        // Build URL per Telebirr web checkout spec: webBaseUrl + rawRequest + otherParams
        return {
            data: resp,
            url: createCheckoutUrl(prepayId, this.endpoint, this.merchantAppId, this.merchantCode, this.privateKey)
        };
    }

    async sendOtp(params: SendOtpParams): Promise<SendOtpResponse> {
        const baseEndpoint = params.endpoint || `${this.endpoint}apiaccess/payment/gateway`;
        const endpoint = baseEndpoint;
        if (!endpoint) throw new TelebirrError("Missing base endpoint. Set TELEBIRR_TOKEN_ENDPOINT or BaseURL or pass params.endpoint", { code: "CONFIG_ERROR" });
        if (!params?.msisdn) throw new TelebirrError("Missing msisdn for sendOtp", { code: "CONFIG_ERROR" });
        if (!params?.cookies) throw new TelebirrError("Missing cookies for sendOtp (JSESSIONID, pay_token, prepay_id)", { code: "CONFIG_ERROR" });

        const timeout = params.timeoutMs ?? this.timeoutMs ?? 10_000;
        const explicitInsecure = (params.allowInsecureTls === true) || (this.allowInsecureTls === true);

        const cookieHeader = typeof params.cookies === "string"
            ? params.cookies
            : [
                `JSESSIONID=${params.cookies.JSESSIONID}`,
                `u-locale=${params.cookies["u-locale"] || "en_US"}`,
                `pay_token="${params.cookies.pay_token}"`,
                `prepay_id=${params.cookies.prepay_id}`,
            ].join("; ");

        const targetUrl = `${endpoint}/payment/web/sendotp`;
        const headers = {
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/json",
            "Cookie": cookieHeader,
            "Origin": endpoint,
            "x-requested-with": "XMLHttpRequest",
        } as const;

        try {
            const { data } = await postViaProxyOrDirect<SendOtpResponse>({
                targetUrl,
                payload: { msisdn: params.msisdn },
                timeout,
                httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                validateStatus: (s) => s >= 200 && s < 300,
                headers,
                proxyUrl: this.proxyUrl,
                proxySecret: this.proxySecret,
            });
            return data;
        } catch (err) {
            if (explicitInsecure || params.forceNoFallback || this.forceNoFallback) throw normalizeAxiosError(err, "preorder");
            if (isCertVerificationError(err)) {
                console.warn("[telebirr] Certificate verification failed. Retrying sendOtp insecurely (NOT for production).");
                const { data } = await postViaProxyOrDirect<SendOtpResponse>({
                    targetUrl,
                    payload: { msisdn: params.msisdn },
                    timeout,
                    httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                    validateStatus: (s) => s >= 200 && s < 300,
                    headers,
                    proxyUrl: this.proxyUrl,
                    proxySecret: this.proxySecret,
                });
                return data;
            }
            throw normalizeAxiosError(err, "preorder");
        }
    }

    async checkPaymentStatus(
        txId: string,
        params: {
            endpoint?: string;
            appKey?: string;
            merchantAppId?: string;
            merchantCode?: string;
            allowInsecureTls?: boolean;
            timeoutMs?: number;
            forceNoFallback?: boolean;
        } = {}): Promise<NormalizedPaymentStatus> {
        const baseEndpoint = `${this.endpoint}apiaccess/payment/gateway`;
        const endpoint = params.endpoint || baseEndpoint;
        const appKey = params.appKey || this.appKey || "";
        const merchantAppId = params.merchantAppId || this.merchantAppId || "";
        const merchantCode = params.merchantCode || this.merchantCode;

        if (!endpoint) throw new TelebirrError("Missing base endpoint. Set TELEBIRR_TOKEN_ENDPOINT or BaseURL or pass params.endpoint", { code: "CONFIG_ERROR" });
        if (!appKey) throw new TelebirrError("Missing app key. Set TELEBIRR_APP_KEY or Fabric_App_ID or pass params.appKey", { code: "CONFIG_ERROR" });
        if (!merchantAppId) throw new TelebirrError("Missing merchant app id. Set TELEBIRR_MERCHANT_APP_ID or pass params.merchantAppId", { code: "CONFIG_ERROR" });
        if (!merchantCode) throw new TelebirrError("Missing merchant code. Set TELEBIRR_MERCHANT_CODE or pass params.merchantCode", { code: "CONFIG_ERROR" });

        const tokenResp = await this.applyFabricToken({
            endpoint,
            allowInsecureTls: params.allowInsecureTls ?? this.allowInsecureTls,
            timeoutMs: params.timeoutMs ?? this.timeoutMs,
            forceNoFallback: params.forceNoFallback ?? this.forceNoFallback,
            appKey: this.appKey,
            appSecret: this.appSecret,
        });
        const fabricToken = tokenResp.token || tokenResp.access_token;
        if (!fabricToken) throw new TelebirrError(
            `No fabric token returned from applyFabricToken. Telebirr responded with: ${JSON.stringify(tokenResp)}`,
            { code: "SDK_ERROR", data: tokenResp }
        );

        const explicitInsecure = (params.allowInsecureTls === true) || (this.allowInsecureTls === true);

        const unsigned = {
            timestamp: createTimeStamp(),
            nonce_str: createNonceStr(),
            method: "payment.queryorder",
            version: "1.0",
            biz_content: {
                appid: merchantAppId,
                merch_code: merchantCode,
                merch_order_id: normalizeMerchantOrderId(txId),
            },
        } as const;

        const signedPayload = {
            ...unsigned,
            sign: signRequestObject(unsigned, this.privateKey),
            sign_type: "SHA256WithRSA" as const,
        };

        const timeout = params.timeoutMs ?? this.timeoutMs ?? 10_000;
        const targetUrl = `${endpoint}/payment/v1/merchant/queryOrder`;

        let raw: QueryOrderResponse;
        try {
            const { data } = await postViaProxyOrDirect<QueryOrderResponse>({
                targetUrl,
                payload: signedPayload,
                timeout,
                httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                validateStatus: (s) => s >= 200 && s < 300,
                headers: {
                    "Content-Type": "application/json",
                    "X-APP-Key": appKey,
                    Authorization: fabricToken,
                },
                proxyUrl: this.proxyUrl,
                proxySecret: this.proxySecret,
            });
            raw = data;
        } catch (err) {
            if (explicitInsecure || params.forceNoFallback || this.forceNoFallback) throw normalizeAxiosError(err, "preorder");
            if (isCertVerificationError(err)) {
                console.warn("[telebirr] Certificate verification failed. Retrying queryOrder insecurely (NOT for production).");
                const { data } = await postViaProxyOrDirect<QueryOrderResponse>({
                    targetUrl,
                    payload: signedPayload,
                    timeout,
                    httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                    validateStatus: (s) => s >= 200 && s < 300,
                    headers: {
                        "Content-Type": "application/json",
                        "X-APP-Key": appKey,
                        Authorization: fabricToken,
                    },
                    proxyUrl: this.proxyUrl,
                    proxySecret: this.proxySecret,
                });
                raw = data;
            } else {
                throw normalizeAxiosError(err, "preorder");
            }
        }

        const biz = raw.biz_content;
        const statusField = biz?.order_status || (biz as any)?.trade_status || null;
        const isPaid = raw.result === "SUCCESS" && statusField === "PAY_SUCCESS";

        const normalized: NormalizedPaymentStatus = {
            raw,
            merchOrderId: biz?.merch_order_id ?? null,
            status: statusField,
            isPaid,
            amount: biz
                ? {
                    total: biz.total_amount,
                    currency: biz.trans_currency,
                }
                : null,
            gatewayOrderId: biz?.payment_order_id ?? null,
        };

        return normalized;
    }

    async refundOrder(
        merchOrderId: string,
        refundRequestNo: string,
        amount: string | number,
        options: {
            endpoint?: string;
            appKey?: string;
            merchantAppId?: string;
            merchantCode?: string;
            currency?: string;
            reason?: string;
            allowInsecureTls?: boolean;
            timeoutMs?: number;
            forceNoFallback?: boolean;
        } = {},
    ): Promise<NormalizedRefundStatus> {
        const baseEndpoint = `${this.endpoint}apiaccess/payment/gateway`;
        const endpoint = options.endpoint || baseEndpoint;
        const appKey = options.appKey || this.appKey || "";
        const merchantAppId = options.merchantAppId || this.merchantAppId || "";
        const merchantCode = options.merchantCode || this.merchantCode;
        const currency = options.currency || "ETB";

        if (!endpoint) throw new TelebirrError("Missing base endpoint. Set TELEBIRR_TOKEN_ENDPOINT or BaseURL or pass options.endpoint", { code: "CONFIG_ERROR" });
        if (!appKey) throw new TelebirrError("Missing app key. Set TELEBIRR_APP_KEY or Fabric_App_ID or pass options.appKey", { code: "CONFIG_ERROR" });
        if (!merchantAppId) throw new TelebirrError("Missing merchant app id. Set TELEBIRR_MERCHANT_APP_ID or pass options.merchantAppId", { code: "CONFIG_ERROR" });
        if (!merchantCode) throw new TelebirrError("Missing merchant code. Set TELEBIRR_MERCHANT_CODE or pass options.merchantCode", { code: "CONFIG_ERROR" });

        const tokenResp = await this.applyFabricToken({
            endpoint,
            allowInsecureTls: options.allowInsecureTls ?? this.allowInsecureTls,
            timeoutMs: options.timeoutMs ?? this.timeoutMs,
            forceNoFallback: options.forceNoFallback ?? this.forceNoFallback,
            appKey: this.appKey,
            appSecret: this.appSecret,
        });
        const fabricToken = tokenResp.token || tokenResp.access_token;
        if (!fabricToken) throw new TelebirrError(
            `No fabric token returned from applyFabricToken. Telebirr responded with: ${JSON.stringify(tokenResp)}`,
            { code: "SDK_ERROR", data: tokenResp }
        );

        const explicitInsecure = (options.allowInsecureTls === true) || (this.allowInsecureTls === true);

        const unsigned: RefundRequestUnsigned = {
            timestamp: createTimeStamp(),
            nonce_str: createNonceStr(),
            method: "payment.refund",
            version: "1.0",
            biz_content: {
                appid: merchantAppId,
                merch_code: merchantCode,
                merch_order_id: normalizeMerchantOrderId(merchOrderId),
                refund_request_no: normalizeMerchantOrderId(refundRequestNo),
                refund_reason: options.reason,
                actual_amount: typeof amount === "number" ? amount.toFixed(2) : amount,
                trans_currency: currency,
            },
        };

        const signed: RefundRequest = {
            ...unsigned,
            sign: signRequestObject(unsigned, this.privateKey),
            sign_type: "SHA256WithRSA",
        };

        const timeout = options.timeoutMs ?? this.timeoutMs ?? 10_000;
        const targetUrl = `${endpoint}/payment/v1/merchant/refund`;

        let raw: RefundResponse;
        try {
            const { data } = await postViaProxyOrDirect<RefundResponse>({
                targetUrl,
                payload: signed,
                timeout,
                httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                validateStatus: (s) => s >= 200 && s < 300,
                headers: {
                    "Content-Type": "application/json",
                    "X-APP-Key": appKey,
                    Authorization: fabricToken,
                },
                proxyUrl: this.proxyUrl,
                proxySecret: this.proxySecret,
            });
            raw = data;
        } catch (err) {
            if (explicitInsecure || options.forceNoFallback || this.forceNoFallback) throw normalizeAxiosError(err, "preorder");
            if (isCertVerificationError(err)) {
                console.warn("[telebirr] Certificate verification failed. Retrying refund insecurely (NOT for production).");
                const { data } = await postViaProxyOrDirect<RefundResponse>({
                    targetUrl,
                    payload: signed,
                    timeout,
                    httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                    validateStatus: (s) => s >= 200 && s < 300,
                    headers: {
                        "Content-Type": "application/json",
                        "X-APP-Key": appKey,
                        Authorization: fabricToken,
                    },
                    proxyUrl: this.proxyUrl,
                    proxySecret: this.proxySecret,
                });
                raw = data;
            } else {
                throw normalizeAxiosError(err, "preorder");
            }
        }

        const biz = raw.biz_content;
        const refundStatus = biz?.refund_status ?? null;
        const isRefunded = raw.result === "SUCCESS" && refundStatus === "REFUND_SUCCESS";

        const normalized: NormalizedRefundStatus = {
            raw,
            merchOrderId: biz?.merch_order_id ?? null,
            refundStatus,
            isRefunded,
            amount: biz
                ? {
                    total: biz.refund_amount,
                    currency: biz.refund_currency,
                }
                : null,
            refundOrderId: biz?.refund_order_id ?? null,
        };

        return normalized;
    }



    verifyWebhookSignature(
        payload: any,
        publicKey: string,
        privateKey: string,
    ): boolean {
        if (!payload || typeof payload !== "object") return false;
        const sign = payload.sign as string | undefined;
        const signType = (payload.sign_type || payload.signType) as string | undefined;
        if (!sign) return false;
        if (signType && !/^SHA256WithRSA$/i.test(signType) && !/^SHA256withRSAandMGF1$/i.test(signType)) {
            // unsupported sign type
            return false;
        }

        const cloned = { ...payload };
        delete (cloned as any).sign;
        delete (cloned as any).sign_type;
        delete (cloned as any).signType;

        const origin = buildSignOriginStr(cloned);
        const verifier = crypto.createVerify("RSA-SHA256");
        verifier.update(origin, "utf8");
        verifier.end();

        const normalizedPub = publicKey.replace(/\\n/g, "\n").trim();
        try {
            return verifier.verify(normalizedPub, sign, "base64");
        } catch {

            return false;
        }
    }




    //#####in APP

    // TypeScript
    // Add these methods inside the TelebirrClient class

    private buildInAppRawRequest(prepayId: string): string {
        const map = {
            appid: this.merchantAppId,
            merch_code: this.merchantCode,
            nonce_str: createNonceStr(),
            prepay_id: prepayId,
            timestamp: createTimeStamp(),
        };
        const sign = signRequestObject(map, this.privateKey);
        return [
            `appid=${map.appid}`,
            `merch_code=${map.merch_code}`,
            `nonce_str=${map.nonce_str}`,
            `prepay_id=${map.prepay_id}`,
            `timestamp=${map.timestamp}`,
            `sign=${sign}`,
            `sign_type=SHA256WithRSA`,
        ].join("&");
    }

    async inappCreateOrderRaw(params: CreateOrderParams & { businessType?: string; payeeIdentifier?: string; payeeIdentifierType?: string; payeeType?: string; redirectUrl?: string; }): Promise<PreOrderResponse> {
        const baseEndpoint = `${this.endpoint}apiaccess/payment/gateway`;
        const endpoint = params.endpoint || baseEndpoint;
        const appKey = params.appKey || this.appKey || "";
        const merchantAppId = params.merchantAppId || this.merchantAppId || "";
        const merchantCode = params.merchantCode || this.merchantCode;

        if (!endpoint) throw new TelebirrError("Missing base endpoint. Set TELEBIRR_TOKEN_ENDPOINT or BaseURL or pass params.endpoint", { code: "CONFIG_ERROR" });
        if (!appKey) throw new TelebirrError("Missing app key. Set TELEBIRR_APP_KEY or Fabric_App_ID or pass params.appKey", { code: "CONFIG_ERROR" });
        if (!merchantAppId) throw new TelebirrError("Missing merchant app id. Set TELEBIRR_MERCHANT_APP_ID or pass params.merchantAppId", { code: "CONFIG_ERROR" });
        if (!merchantCode) throw new TelebirrError("Missing merchant code. Set TELEBIRR_MERCHANT_CODE or pass params.merchantCode", { code: "CONFIG_ERROR" });

        const tokenResp = await this.applyFabricToken({
            endpoint,
            allowInsecureTls: params.allowInsecureTls ?? this.allowInsecureTls,
            timeoutMs: params.timeoutMs ?? this.timeoutMs,
            forceNoFallback: params.forceNoFallback ?? this.forceNoFallback,
            appKey: this.appKey,
            appSecret: this.appSecret,
        });
        const fabricToken = tokenResp.token || tokenResp.access_token;
        if (!fabricToken) throw new TelebirrError(
            `No fabric token returned from applyFabricToken. Telebirr responded with: ${JSON.stringify(tokenResp)}`,
            { code: "SDK_ERROR", data: tokenResp }
        );

        const unsigned: PreOrderRequestUnsigned = {
            timestamp: createTimeStamp(),
            nonce_str: createNonceStr(),
            method: "payment.preorder",
            version: "1.0",
            biz_content: {
                notify_url: params.notifyUrl,
                trade_type: "InApp",
                appid: merchantAppId,
                merch_code: merchantCode,
                merch_order_id: params.reference,
                title: params.title,
                business_type: params.businessType ?? "BuyGoods",
                total_amount: params.amount.toString(),
                trans_currency: params.currency ?? "ETB",
                timeout_express: params.timeoutExpress ?? "120m",
                payee_identifier: params.payeeIdentifier ?? merchantCode,
                payee_identifier_type: params.payeeIdentifierType ?? "04",
                payee_type: params.payeeType ?? "3000",
                redirect_url: params.redirectUrl ?? "https://www.bing.com",
            },
        };

        const reqObject: PreOrderRequest = {
            ...unsigned,
            sign: signRequestObject(unsigned, this.privateKey),
            sign_type: "SHA256WithRSA",
        };

        const timeout = params.timeoutMs ?? this.timeoutMs ?? 10_000;
        const targetUrl = `${endpoint}/payment/v1/merchant/inapp/createOrder`;
        const explicitInsecure = (params.allowInsecureTls === true) || (this.allowInsecureTls === true);

        try {
            const { data } = await postViaProxyOrDirect<PreOrderResponse>({
                targetUrl,
                payload: reqObject,
                timeout,
                httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                validateStatus: (s) => s >= 200 && s < 300,
                headers: {
                    "Content-Type": "application/json",
                    "X-APP-Key": appKey,
                    Authorization: fabricToken,
                },
                proxyUrl: this.proxyUrl,
                proxySecret: this.proxySecret,
            });
            return data;
        } catch (err) {
            if (explicitInsecure || params.forceNoFallback || this.forceNoFallback) throw normalizeAxiosError(err, "preorder");
            if (isCertVerificationError(err)) {
                console.warn("[telebirr] Certificate verification failed. Retrying inapp preorder insecurely (NOT for production).");
                const { data } = await postViaProxyOrDirect<PreOrderResponse>({
                    targetUrl,
                    payload: reqObject,
                    timeout,
                    httpsAgent: new https.Agent({ rejectUnauthorized: false }),
                    validateStatus: (s) => s >= 200 && s < 300,
                    headers: {
                        "Content-Type": "application/json",
                        "X-APP-Key": appKey,
                        Authorization: fabricToken,
                    },
                    proxyUrl: this.proxyUrl,
                    proxySecret: this.proxySecret,
                });
                return data;
            }
            throw normalizeAxiosError(err, "preorder");
        }
    }

    async inappCreateOrder(params: CreateOrderParams & { businessType?: string; payeeIdentifier?: string; payeeIdentifierType?: string; payeeType?: string; redirectUrl?: string; }): Promise<{ data: PreOrderResponse; rawRequest: string }> {
        const resp = await this.inappCreateOrderRaw(params);
        const prepayId = resp?.biz_content?.prepay_id;
        console.log(resp)
        if (!prepayId) throw new TelebirrError("No prepay_id returned in Telebirr response", { code: "SDK_ERROR", data: resp });

        const rawRequest = this.buildInAppRawRequest(prepayId);
        return { data: resp, rawRequest };
    }


}

function normalizeMerchantOrderId(ref: string): string {
    // Keep only alphanumeric characters to satisfy Telebirr pattern ^[A-Za-z0-9]+$
    let cleaned = (ref || "").replace(/[^A-Za-z0-9]/g, "");
    if (!cleaned) {
        // Fallback to a timestamp-based ID if everything was stripped
        cleaned = `ORD${Date.now()}`;
    }
    // Telebirr doesn’t clearly document max length in this SDK, but many
    // gateways cap around 64 chars. Trim conservatively to avoid rejections.
    const MAX_LEN = 64;
    if (cleaned.length > MAX_LEN) {
        cleaned = cleaned.slice(0, MAX_LEN);
    }
    return cleaned;
}
