import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DistributedLockService } from '../locks/distributed-lock.service';

@Injectable()
export class ReportService {
  private readonly logger = new Logger(ReportService.name);

  constructor(private readonly locks: DistributedLockService) {}

  @Cron('0 3 * * *', { timeZone: 'Asia/Shanghai' })
  async dailyReconcile() {
    let release: (() => void) | undefined;
    try {
      release = await this.locks.acquireLock('daily-reconcile', 5 * 60_000);
    } catch {
      return; // 别的实例在执行
    }
    try {
      this.logger.log('执行每日对账');
    } finally {
      await release!();
    }
  }
}
