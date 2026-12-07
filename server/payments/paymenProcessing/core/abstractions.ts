// Base abstractions with generics to encode provider/method/mode constraints
import type {
  PaymentMethodKey,
  PaymentMode,
  ProviderKey,
  InitiateArgsFor,
  InitiateReturnFor,
  StatusArgsFor,
  StatusReturnFor,
  RefundArgsFor,
  RefundReturnFor,
  WebhookArgsFor,
  WebhookReturnFor,
} from "./types";

export abstract class PaymentMethod<P extends ProviderKey, K extends PaymentMethodKey, M extends PaymentMode> {
  readonly providerKey: P; // binds method to a provider at type-level
  readonly key: K;
  readonly name: string;
  readonly imageURL: string;
  readonly modes: readonly M[];

  protected constructor(options: {
    providerKey: P;
    key: K;
    name: string;
    imageURL: string;
    modes: readonly M[];
  }) {
    this.providerKey = options.providerKey;
    this.key = options.key;
    this.name = options.name;
    this.imageURL = options.imageURL;
    this.modes = options.modes;
  }
}

export abstract class PaymentProvider<P extends ProviderKey, M extends PaymentMethod<P, any, any>> {
  readonly key: P;
  readonly name: string;
  readonly imageURL: string;
  readonly Methods: readonly M[];

  protected constructor(options: {
    key: P;
    name: string;
    imageURL: string;
    Methods: readonly M[];
  }) {
    this.key = options.key;
    this.name = options.name;
    this.imageURL = options.imageURL;
    this.Methods = options.Methods;
  }

  abstract webhook(args: WebhookArgsFor<P>): Promise<WebhookReturnFor<P>> | WebhookReturnFor<P>;
  abstract initiatePayment(args: InitiateArgsFor<P>): Promise<InitiateReturnFor<P>> | InitiateReturnFor<P>;
  abstract checkPaymentStatus(args: StatusArgsFor<P>): Promise<StatusReturnFor<P>> | StatusReturnFor<P>;
  abstract refund(args: RefundArgsFor<P>): Promise<RefundReturnFor<P>> | RefundReturnFor<P>;
}
