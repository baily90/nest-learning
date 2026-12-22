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

  async createOrder(
    idempotencyKey: string,
    userId: number,
    items: { productId: number; qty: number }[],
  ) {
    // 幂等：已处理过就返回旧结果
    const existing = await this.prisma.idempotencyKey.findUnique({
      where: { key: idempotencyKey },
    });
    if (existing) return JSON.parse(existing.result!);

    const order = await this.prisma.$transaction(async (tx) => {
      const o = await tx.order.create({ data: { userId } });
      await tx.orderItem.createMany({
        data: items.map((i) => ({ ...i, orderId: o.id })),
      });
      // 写 outbox（和订单同事务，同生共死）
      await tx.outbox.create({
        data: { event: 'order.created', payload: JSON.stringify({ orderId: o.id }) },
      });
      // 记幂等键
      await tx.idempotencyKey.create({
        data: { key: idempotencyKey, result: JSON.stringify(o) },
      });
      return o;
    });

    return order;
  }

  async listOrders(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: { include: { product: true } } },
    });
  }
}
