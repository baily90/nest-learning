import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class ReportService {
  private readonly logger = new Logger(ReportService.name);

  @Cron('0 3 * * *', { timeZone: 'Asia/Shanghai' })
  async dailyReconcile() {
    // 生产要配分布式锁（第 38 章），这里简化
    this.logger.log('执行每日对账');
  }
}
