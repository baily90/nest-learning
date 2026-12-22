import { Module } from '@nestjs/common';
import { ProductModule } from './products/product.module';
import { TenantModule } from './tenant/tenant.module';
import { PaymentModule } from './payment/payment.module';

@Module({
  imports: [
    ProductModule,
    TenantModule,
    PaymentModule.forRootAsync({
      useFactory: () => ({ apiKey: process.env.PAY_API_KEY ?? 'dev-key' }),
    }),
  ],
})
export class AppModule {}
