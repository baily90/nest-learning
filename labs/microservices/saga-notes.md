# 分布式事务 Saga（第 43 章）

跨服务的"下单"拆成多个本地事务 + 补偿。协调者（Orchestration）实现：

```typescript
@Injectable()
export class OrderSagaOrchestrator {
  async placeOrder(dto) {
    const executed = [];   // 记录已执行步骤，用于补偿

    try {
      const order = await this.orderService.create(dto);
      executed.push({ compensate: () => this.orderService.cancel(order.id) });

      await this.inventoryService.deduct(dto.items);
      executed.push({ compensate: () => this.inventoryService.restore(dto.items) });

      await this.paymentService.charge(dto.amount);
      return order;
    } catch (e) {
      // 反向补偿：逆序执行已成功步骤的补偿
      for (const step of executed.reverse()) {
        try { await step.compensate(); } catch (err) { /* 补偿失败要重试/告警 */ }
      }
      throw e;
    }
  }
}
```

关键机制（见正文第 43 章）：
- 每步"写数据 + 发消息"用 Outbox（第 36 章）
- 补偿要逆序 + 幂等
- 协调者用持久化工作流（第 37 章）避免单点
