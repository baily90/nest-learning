import { Module, DynamicModule } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { PAYMENT_CONFIG } from './payment.constants';

@Module({})
export class PaymentModule {
  static forRoot(options: { apiKey: string }): DynamicModule {
    return {
      module: PaymentModule,
      providers: [
        { provide: PAYMENT_CONFIG, useValue: options },
        PaymentService,
      ],
      exports: [PaymentService],
    };
  }

  static forRootAsync(options: {
    useFactory: (...args: any[]) => { apiKey: string } | Promise<{ apiKey: string }>;
    inject?: any[];
  }): DynamicModule {
    return {
      module: PaymentModule,
      providers: [
        {
          provide: PAYMENT_CONFIG,
          useFactory: options.useFactory,
          inject: options.inject ?? [],
        },
        PaymentService,
      ],
      exports: [PaymentService],
    };
  }
}
