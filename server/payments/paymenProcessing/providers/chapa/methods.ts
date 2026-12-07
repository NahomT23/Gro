import { PaymentMethod } from "../../core/abstractions";
import { PaymentMethodKey, PaymentMode } from "../../core/types";

export class PaymentMChapa_TeleBirr extends PaymentMethod<
    "chapa",
    PaymentMethodKey.telebirr,
    PaymentMode.ussd | PaymentMode.web
> {
    constructor(modes: readonly (PaymentMode.ussd | PaymentMode.web)[] = []) {
        super({
            providerKey: "chapa",
            key: PaymentMethodKey.telebirr,
            name: "TeleBirr via Chapa",
            imageURL: "https://",
            modes,
        });
    }
}

export class PaymentMChapa_Mpesa extends PaymentMethod<
    "chapa",
    PaymentMethodKey.mpesa,
    PaymentMode.ussd | PaymentMode.web
> {
    constructor(modes: readonly (PaymentMode.ussd | PaymentMode.web)[] = []) {
        super({
            providerKey: "chapa",
            key: PaymentMethodKey.mpesa,
            name: "M-Pesa via Chapa",
            imageURL: "https://",
            modes,
        });
    }
}

export class PaymentMChapa_Ebirr extends PaymentMethod<
    "chapa",
    PaymentMethodKey.ebirr,
    PaymentMode.ussd | PaymentMode.web
> {
    constructor(modes: readonly (PaymentMode.ussd | PaymentMode.web)[] = []) {
        super({
            providerKey: "chapa",
            key: PaymentMethodKey.ebirr,
            name: "eBirr via Chapa",
            imageURL: "https://",
            modes,
        });
    }
}

export class PaymentMChapa_CbeBirr extends PaymentMethod<
    "chapa",
    PaymentMethodKey.cbebirr,
    PaymentMode.ussd | PaymentMode.web
> {
    constructor(modes: readonly (PaymentMode.ussd | PaymentMode.web)[] = []) {
        super({
            providerKey: "chapa",
            key: PaymentMethodKey.cbebirr,
            name: "CBEBirr via Chapa",
            imageURL: "https://",
            modes,
        });
    }
}