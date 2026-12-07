// Public library facade with strongly-typed API based on per-provider args/returns
import { type InitiateArgs, type InitiateReturn, type ProviderKey, type RefundArgs, type RefundReturn, type StatusArgs, type StatusReturn, type WebhookArgs, type WebhookReturn } from "./types";
import {PaymentProvider} from "./abstractions";

export class PaymentInstance {
  readonly paymentProviders: readonly PaymentProvider<any, any>[];
  private readonly map: Map<ProviderKey, PaymentProvider<any, any>>;

  constructor(options: { paymentProviders: readonly PaymentProvider<any, any>[] }) {
    this.paymentProviders = options.paymentProviders;
    this.map = new Map(options.paymentProviders.map((p) => [p.key as ProviderKey, p]));
  }

  private getProvider(key: ProviderKey): PaymentProvider<any, any> {
    const p = this.map.get(key);
    if (!p) throw new Error(`Payment provider not registered: ${key}`);
    return p;
  }

  async webhook(args: WebhookArgs): Promise<WebhookReturn> {
    const provider = this.getProvider(args.provider as ProviderKey);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return await provider.webhook(args as any) as WebhookReturn;
  }

  async initiatePayment(args: InitiateArgs): Promise<InitiateReturn> {
    const provider = this.getProvider(args.provider as ProviderKey);
    return await provider.initiatePayment(args as any) as InitiateReturn;
  }

  async checkPaymentStatus(args: StatusArgs): Promise<StatusReturn> {
    const provider = this.getProvider(args.provider as ProviderKey);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return await provider.checkPaymentStatus(args as any) as StatusReturn;
  }

  async refund(args: RefundArgs): Promise<RefundReturn> {
    const provider = this.getProvider(args.provider as ProviderKey);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return await provider.refund(args as any) as RefundReturn;
  }
}