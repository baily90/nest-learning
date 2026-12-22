import { Module } from '@nestjs/common';
import { ProductController } from './product.controller';
import { ProductService, TAX_RATE } from './product.service';
import { ProductRepository } from './product.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [ProductController],
  providers: [
    ProductService,
    ProductRepository,
    {
      provide: TAX_RATE,
      useFactory: () => Number(process.env.TAX_RATE ?? 0.13),
    },
  ],
})
export class ProductModule {}
