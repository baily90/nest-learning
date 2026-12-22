import { Controller, UseGuards, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RpcExceptionFilter } from './rpc-exception.filter';
import { RpcAuthGuard } from './rpc-auth.guard';

@Controller()
export class ProductController {
  @UseGuards(RpcAuthGuard)
  @UseFilters(RpcExceptionFilter)
  @MessagePattern('get-products')
  getProducts(@Payload() data: any) {
    // 序列化注意：Date/BigInt 会被 JSON 降级（见正文第 42 章）
    return [
      { id: 1, name: '键盘', price: 299 },
      { id: 2, name: '鼠标', price: 99 },
    ];
  }
}
