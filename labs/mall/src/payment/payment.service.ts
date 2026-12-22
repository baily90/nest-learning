import { Injectable, Inject } from '@nestjs/common';
import { PAYMENT_CONFIG } from './payment.constants';

@Injectable()
export class PaymentService {
  constructor(@Inject(PAYMENT_CONFIG) private readonly config: { apiKey: string }) {}

  async charge(amount: number) {
    return { amount, apiKey: this.config.apiKey };
  }
}
