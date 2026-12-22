import { Module } from '@nestjs/common';
import { ProductModule } from './products/product.module';
import { TenantModule } from './tenant/tenant.module';

@Module({
  imports: [ProductModule, TenantModule],
})
export class AppModule {}
