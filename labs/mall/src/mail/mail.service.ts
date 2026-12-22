import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendOrderConfirm(to: string, context: { orderId: number }) {
    // 生产走 SMTP/邮件服务商 API + 模板；这里 console 模拟
    this.logger.log(`发送订单确认邮件给 ${to}，订单 ${context.orderId}`);
  }
}
