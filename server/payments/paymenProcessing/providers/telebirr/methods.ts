import {PaymentMethod} from "../../core/abstractions";
import {PaymentMethodKey, PaymentMode} from "../../core/types";

export class PaymentMTeleBirr_native extends PaymentMethod<
  "telebirr",
  PaymentMethodKey.telebirr,
  PaymentMode.inApp | PaymentMode.web | PaymentMode.scan_otp | PaymentMode.ussd
> {
  constructor(modes: readonly (PaymentMode.inApp | PaymentMode.web | PaymentMode.scan_otp | PaymentMode.ussd)[] = []) {
    super({
      providerKey: "telebirr",
      key: PaymentMethodKey.telebirr,
      name: "TeleBirr Native",
      imageURL: "https://",
      modes,
    });
  }
}