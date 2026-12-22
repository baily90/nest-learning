import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class OutboxRelay {
  private readonly logger = new Logger(OutboxRelay.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emitter: EventEmitter2,
  ) {}

  @Interval(1000)
  async relay() {
    const pending = await this.prisma.outbox.findMany({
      where: { sentAt: null },
      take: 100,
    });

    for (const msg of pending) {
      try {
        // 发到事件总线（生产发消息队列）
        this.emitter.emit(msg.event, JSON.parse(msg.payload));
        await this.prisma.outbox.update({
          where: { id: msg.id },
          data: { sentAt: new Date() },
        });
      } catch (e) {
        this.logger.error('outbox 发送失败', (e as Error).stack);
      }
    }
  }
}
