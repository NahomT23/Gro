import process from "node:process";
import console from "node:console";
import type { ChapaCheckStatus, ChapaResponse, ChapaTransactionPayload } from "./chapaWebhookTypes";

/**
 * Initialize a Chapa transaction
 * @param payload - Transaction payload with amount, currency, tx_ref, phone_number, etc.
 * @param paymentMethod - The payment method to use (telebirr, mpesa, cbebirr, ebirr, enat_bank)
 * @param secretKey - Chapa secret key
 * @param useCheckout - If true, uses the /transaction/initialize API (returns checkout_url for web redirect).
 *                      If false, uses the /charges API (for mobile USSD payments).
 */
export async function initializeChapaTransaction(
  payload: ChapaTransactionPayload,
  paymentMethod: 'telebirr' | 'mpesa' | 'cbebirr' | 'ebirr' | 'enat_bank',
  secretKey: string,
  useCheckout: boolean = false,
): Promise<ChapaResponse> {
  try {
    const secret = secretKey;
    if (!secret) {
      console.error('[Chapa] CHAPA_SECRET_KEY is not set');
      throw {
        status: 'failed',
        message: 'CHAPA_SECRET_KEY is not set in environment.',
        data: null,
      };
    }

    const amount = payload?.amount;
    const currency = payload?.currency || 'ETB';
    const txRef = payload?.tx_ref;
    const email = payload?.email || '';
    const firstName = payload?.first_name || 'Customer';
    const lastName = payload?.last_name || '';
    const phone = payload?.phone_number || '';
    const callbackUrl = payload?.callback_url || '';
    const returnUrl = payload?.return_url || '';
    const title = payload?.customization?.title || 'Payment';
    const description = payload?.customization?.description || '';

    // For checkout mode, we don't need phone number
    if (!useCheckout) {
      if (!amount || !currency || !txRef || !phone) {
        throw {
          status: 'failed',
          message: 'Missing required fields: amount, currency, tx_ref, or mobile.',
          data: null,
        };
      }
    }
    else {
      if (!amount || !currency || !txRef) {
        throw {
          status: 'failed',
          message: 'Missing required fields: amount, currency, or tx_ref.',
          data: null,
        };
      }
    }

    if (useCheckout) {
      // Use the /transaction/initialize API for web checkout
      const body = {
        amount: String(amount),
        currency: String(currency),
        tx_ref: String(txRef),
        email: email || '',
        first_name: firstName,
        last_name: lastName,
        phone_number: phone,
        callback_url: callbackUrl,
        return_url: returnUrl,
        customization: {
          title: title,
          description: description,
        },
      };

      // FINDING-008: do not log body — contains amount/tx_ref/customer details
      const response = await fetch('https://api.chapa.co/v1/transaction/initialize', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${secret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      let result: any = null;
      try {
        result = await response.json();
      } catch {
        // ignore JSON parse errors
      }

      if (!response.ok) {
        const message = result?.message || `HTTP ${response.status} from Chapa`;
        console.error('[Chapa] Checkout error', { status: response.status, message });
        return { status: 'failed', message, data: null } as ChapaResponse;
      }

      console.info('[Chapa] Checkout initiated', { status: result?.status });

      return (result || {
        status: 'failed',
        message: 'Empty response from Chapa.',
        data: null,
      }) as ChapaResponse;

    }
    else {
      // Use the /charges API for mobile USSD payments
      const form = new FormData();
      form.set('amount', String(amount));
      form.set('currency', String(currency));
      form.set('tx_ref', String(txRef));
      form.set('mobile', String(phone));

      console.info('[Chapa] Using charges API', { paymentMethod });

      const response = await fetch(`https://api.chapa.co/v1/charges?type=${paymentMethod}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
        } as any,
        body: form as any,
      });

      let result: any = null;
      try {
        result = await response.json();
      } catch {
        // ignore JSON parse errors
      }

      if (!response.ok) {
        const message = result?.message || `HTTP ${response.status} from Chapa`;
        console.error('[Chapa] Charges error', { status: response.status, message });
        return { status: 'failed', message, data: null } as ChapaResponse;
      }

      console.info('[Chapa] Charges initiated', { status: result?.status });

      return (result || {
        status: 'failed',
        message: 'Empty response from Chapa.',
        data: null,
      }) as ChapaResponse;
    }
  } catch (err: any) {
    console.error('[Chapa] Transaction error:', err?.message ?? err);
    return {
      status: 'failed',
      message: err?.message || 'Network error contacting Chapa.',
      data: null,
    } as ChapaResponse;
  }
}


export async function getChapaTransactionStatus(
  txRef: string,
  secretKey: string,
): Promise<ChapaCheckStatus> {
  const secret = secretKey;
  if (!secret) {
    return {
      status: 'failed',
      message: 'CHAPA_SECRET_KEY is not set in environment.',
      data: null,
    } as ChapaCheckStatus;
  }

  if (!txRef) {
    return {
      status: 'failed',
      message: 'tx_ref is required to verify transaction.',
      data: null,
    } as ChapaCheckStatus;
  }

  try {
    const response = await fetch(
      `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secret}`,
        } as any,
      },
    );

    let result: any = null;
    try {
      result = await response.json();
    } catch {
      // ignore JSON parse errors
    }

    if (!response.ok) {
      const message = result?.message || `HTTP ${response.status} from Chapa`;
      return { status: 'failed', message, data: null } as ChapaCheckStatus;
    }

    return (result || {
      status: 'failed',
      message: 'Empty response from Chapa.',
      data: null,
    }) as ChapaCheckStatus;
  } catch (err: any) {
    return {
      status: 'failed',
      message: err?.message || 'Network error contacting Chapa.',
      data: null,
    } as ChapaCheckStatus;
  }
}

// --- Refund ---

export async function initiateChapaRefund(
  txRef: string,
  secretKey: string,
  options?: { reason?: string; amount?: number; meta?: Record<string, string> },
): Promise<import('./chapaWebhookTypes').ChapaRefundResponse> {
  if (!secretKey) {
    return { status: 'failed', message: 'CHAPA_SECRET_KEY is not set.', data: null };
  }
  if (!txRef) {
    return { status: 'failed', message: 'tx_ref is required to initiate refund.', data: null };
  }

  try {
    const form = new URLSearchParams();
    if (options?.reason) form.set('reason', options.reason);
    if (options?.amount) form.set('amount', String(options.amount));
    if (options?.meta) {
      for (const [key, value] of Object.entries(options.meta)) {
        form.set(`meta[${key}]`, value);
      }
    }

    const response = await fetch(
      `https://api.chapa.co/v1/refund/${encodeURIComponent(txRef)}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      },
    );

    let result: any = null;
    try { result = await response.json(); } catch { /* ignore */ }

    console.info('[Chapa] Refund response', { status: response.status, resultStatus: result?.status });

    if (!response.ok) {
      const message = result?.message || `HTTP ${response.status} from Chapa refund`;
      console.error('[Chapa] Refund failed', { status: response.status, message });
      return { status: 'failed', message, data: null };
    }

    return (result || { status: 'failed', message: 'Empty response from Chapa refund.', data: null });
  } catch (err: any) {
    console.error('[Chapa] Refund exception:', err?.message ?? err);
    return { status: 'failed', message: err?.message || 'Network error during Chapa refund.', data: null };
  }
}

export async function verifyChapaRefund(
  refId: string,
  secretKey: string,
): Promise<import('./chapaWebhookTypes').ChapaRefundVerifyResponse> {
  if (!secretKey) {
    return { status: 'failed', message: 'CHAPA_SECRET_KEY is not set.', data: null };
  }
  if (!refId) {
    return { status: 'failed', message: 'ref_id is required to verify refund.', data: null };
  }

  try {
    const response = await fetch(
      `https://api.chapa.co/v1/refund/${encodeURIComponent(refId)}/verify`,
      {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${secretKey}` } as any,
      },
    );

    let result: any = null;
    try { result = await response.json(); } catch { /* ignore */ }

    if (!response.ok) {
      const message = result?.message || `HTTP ${response.status} from Chapa refund verify`;
      return { status: 'failed', message, data: null };
    }

    return (result || { status: 'failed', message: 'Empty response.', data: null });
  } catch (err: any) {
    return { status: 'failed', message: err?.message || 'Network error during Chapa refund verify.', data: null };
  }
}

// --- Transfers / Payouts (wallet -> bank) ---

/**
 * A single payout/transfer made out of the merchant Chapa wallet, as returned by
 * the "List all transfers" endpoint. Field names mirror the `payout.*` webhook
 * payload (PayoutEvent in chapaWebhookTypes.ts). Typed loosely — Chapa's list
 * response is not strictly documented, so unknown extras are tolerated.
 */
export type ChapaTransfer = {
  account_name?: string | null;
  account_number?: string | null;
  currency?: string | null;
  amount?: string | number | null;     // gross amount transferred
  charge?: string | number | null;     // Chapa fee withheld
  transfer_method?: string | null;
  narration?: string | null;
  chapa_transfer_id?: string | number | null;
  bank_code?: string | number | null;
  bank_name?: string | null;
  bank_reference?: string | null;
  cross_party_reference?: string | null;
  status?: string | null;              // 'success' | 'pending' | 'failed' ...
  reference?: string | null;           // merchant reference (our dedupe key)
  chapa_reference?: string | null;     // Chapa's reference (fallback dedupe key)
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type ChapaTransfersResult =
  | { status: 'success'; message?: string; data: ChapaTransfer[] }
  | { status: 'failed'; message: string; data: null };

/**
 * List payouts/transfers made from the merchant wallet.
 * GET https://api.chapa.co/v1/transfers (filterable by date/currency/status).
 *
 * Used by the settlement sync feature to reconcile historical wallet sweeps.
 * Returns a normalized array regardless of whether Chapa nests the list under
 * `data` or `data.data` (paginated shape).
 */
export async function listChapaTransfers(
  secretKey: string,
  options?: { fromDate?: string; toDate?: string; currency?: string; status?: string },
): Promise<ChapaTransfersResult> {
  if (!secretKey) {
    return { status: 'failed', message: 'CHAPA_SECRET_KEY is not set.', data: null };
  }

  try {
    const params = new URLSearchParams();
    if (options?.fromDate) params.set('from_date', options.fromDate);
    if (options?.toDate) params.set('to_date', options.toDate);
    // Chapa requires lowercase currency/status enum values (422 otherwise).
    params.set('currency', (options?.currency ?? 'ETB').toLowerCase());
    if (options?.status) params.set('status', options.status.toLowerCase());

    // Chapa paginates transfers (10/page) with a `meta.last_page`. Walk every
    // page so a historical sync can't silently miss older payouts. Cap the page
    // count defensively to avoid an unbounded loop on a malformed response.
    const all: ChapaTransfer[] = [];
    const MAX_PAGES = 200;
    for (let page = 1; page <= MAX_PAGES; page++) {
      params.set('page', String(page));
      const response = await fetch(
        `https://api.chapa.co/v1/transfers?${params.toString()}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${secretKey}` } as any,
        },
      );

      let result: any = null;
      try { result = await response.json(); } catch { /* ignore */ }

      if (!response.ok) {
        // Chapa validation errors return `message` as an object keyed by field,
        // e.g. { currency: ["currency must be one of: etb, usd."] }. Flatten it so
        // callers get a readable string instead of "[object Object]".
        const rawMsg = result?.message;
        let message: string;
        if (typeof rawMsg === 'string') {
          message = rawMsg;
        } else if (rawMsg && typeof rawMsg === 'object') {
          message = Object.entries(rawMsg)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
            .join('; ');
        } else {
          message = `HTTP ${response.status} from Chapa transfers`;
        }
        return { status: 'failed', message, data: null };
      }

      // Chapa may return { data: [...] } or a paginated { data: { data: [...] } }.
      const raw = result?.data;
      const list: ChapaTransfer[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
          ? raw.data
          : [];
      all.push(...list);

      const lastPage = Number(result?.meta?.last_page ?? page);
      if (list.length === 0 || page >= lastPage) break;
    }

    return { status: 'success', data: all };
  } catch (err: any) {
    return {
      status: 'failed',
      message: err?.message || 'Network error contacting Chapa transfers.',
      data: null,
    };
  }
}
