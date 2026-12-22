import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrderService {
  constructor(
    private readonly prisma: PrismaService,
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

    // 异步发邮件，立即返回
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
