type CommonChargeFields = {
    first_name?: string | null;
    last_name?: string | null;
    email: string | null;
    mobile: string;
    currency: string;
    amount: string;
    charge: string;
    status: 'success' | 'refunded' | 'reversed' | 'failed/cancelled';
    mode: 'live' | 'test';
    reference: string;
    created_at: string;
    updated_at: string;
    type: string;
    tx_ref: string;
    payment_method: string;
    customization?: {
        title?: string | null;
        description?: string | null;
        logo?: string | null;
    } | null;
    meta: any;
};

export type ChargeEvent = {
    event: 'charge.success' | 'charge.refunded' | 'charge.reversed' | 'charge.failed/cancelled';
} & CommonChargeFields;

type PayoutStatus = 'success' | 'failed/cancelled';

type PayoutEvent = {
    event: 'payout.success' | 'payout.failed/cancelled';
    type: 'Payout';
    account_name: string;
    account_number: string;
    bank_id: number;
    bank_name: string;
    amount: string;
    charge: string;
    currency: string;
    status: PayoutStatus;
    reference: string;
    chapa_reference: string;
    bank_reference: string;
    created_at: string;
    updated_at: string;
};

export type ChapaWebhookEvent = ChargeEvent | PayoutEvent;


export type ChapaSuccessResponse = {
    message: string;
    status: 'success';
    data: {
        auth_type: string,
        requestID: string,
        payment_status: string,
        meta: {
            message: string,
            ref_id: string,
            verification_type: string,
            status: string,
            data: null
        }
    };
};


export type ChapaCheckStatus = ChapaCheckStatusSuccessResponse | ChapaErrorResponse;

export type ChapaCheckStatusSuccessResponse = {
    message: string,
    status: 'success',
    data: {
        first_name?: string | null,
        last_name?: string | null,
        email?: string | null,
        phone_number: string,
        currency: string,
        amount: number,
        charge: number,
        mode: string,
        method: string,
        type: string,
        status: string,
        reference: string,
        tx_ref: string,
        customization: { title?: string | null, description?: string | null, logo?: string | null },
        meta?: object | null,
        created_at: string,
        updated_at: string
    }
}






    export type ChapaErrorResponse =
{
    message: string;
    status: 'failed';
    data: null;
}
;

export type ChapaResponse = ChapaSuccessResponse | ChapaErrorResponse;

export type ChapaTransactionPayload = {
    amount: string;
    currency: 'ETB';
    email: string;
    first_name: string;
    last_name: string;
    phone_number: string;
    tx_ref: string;
    callback_url: string;
    return_url: string;
    customization?: {
        title?: string;
        description?: string;
    };
    meta?: {
        hide_receipt?: string;
        [key: string]: any;
    };
};

// --- Refund Types ---

export type ChapaRefundResponse = {
    message: string;
    status: 'success' | 'failed';
    data: {
        ref_id: string;
        amount: number;
        currency: string;
        payment_reference: string;
        merchant_reference: string | null;
        status: 'initiated' | 'refunded' | 'reversed';
        created_at: string;
        updated_at: string;
    } | null;
};

export type ChapaRefundVerifyResponse = {
    message: string;
    status: 'success' | 'failed';
    data: {
        amount: number;
        currency: string;
        ref_id: string;
        payment_reference: string;
        merchant_reference: string | null;
        status: 'initiated' | 'refunded' | 'reversed';
        created_at: string;
        updated_at: string;
    } | null;
};