import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

@Injectable()
export class PointListener {
  private readonly logger = new Logger(PointListener.name);

  @OnEvent('order.created')
  async handle(payload: { orderId: number }) {
    try {
      this.logger.log(`加积分：订单 ${payload.orderId}`);
    } catch (e) {
      this.logger.error('扣积分失败', e.stack);
    }
  }
}
