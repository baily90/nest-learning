import { Processor, Process, OnWorkerEvent } from '@nestjs/bull';
import { InjectQueue } from '@nestjs/bull';
import { Job, Queue } from 'bull';
import { Logger } from '@nestjs/common';

@Processor('mail')
export class MailProcessor {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(@InjectQueue('mail-dead') private readonly deadQueue: Queue) {}

  @Process('send-confirm')
  async handle(job: Job<{ orderId: number }>) {
    // 幂等：这里简化为直接发送（生产要查 isSent 跳过重复）
    this.logger.log(`发送确认邮件：订单 ${job.data.orderId}`);
  }

  @OnWorkerEvent('failed')
  async onFailed(job: Job, err: Error) {
    if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
      await this.deadQueue.add('dead', { ...job.data, error: err.message });
    }
  }
}
