import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emitter: EventEmitter2,
    @InjectQueue('mail') private readonly mailQueue: Queue,
  ) {}

  async createOrder(userId: number, items: { productId: number; qty: number }[]) {
    const order = await this.prisma.$transaction(async (tx) => {
      const o = await tx.order.create({ data: { userId } });
      await tx.orderItem.createMany({
        data: items.map((i) => ({ ...i, orderId: o.id })),
      });
      return o;
    });

    // 进程内事件：扣积分（丢了无所谓）
    this.emitter.emit('order.created', { orderId: order.id });

    // 队列：发邮件（丢了会出事）
    await this.mailQueue.add(
      'send-confirm',
      { orderId: order.id },
      {
        jobId: `confirm-${order.id}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: 100,
        removeOnFail: 1000,
      },
    );

    return order;
  }

  async listOrders(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: { include: { product: true } } },
    });
  }
}
