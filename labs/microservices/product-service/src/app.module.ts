import { Module } from '@nestjs/common';
import { ProductController } from './product.controller';
import { RpcAuthGuard } from './rpc-auth.guard';

@Module({
  controllers: [ProductController],
  providers: [RpcAuthGuard],
})
export class AppModule {}
