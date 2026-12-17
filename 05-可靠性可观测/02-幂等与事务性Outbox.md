# 第22章：幂等与事务性 Outbox

## 引言

电商支付回调有两个经典事故：

1. **重复支付**：用户点一次支付，网络抖动导致请求重试两次，扣了两笔钱。
2. **消息丢失**：下单成功要发"扣库存"消息，结果写订单成功，但发消息时进程崩了——订单在，消息没了，库存对不上。

这两个事故的解法，分别是**幂等**和**事务性 Outbox**——分布式系统里最重要的两个可靠性模式。这一章把机制和完整实现讲透。

## 核心概念

### 一句话说清它解决什么问题

**幂等解决"同一操作重复执行也不会出错"；事务性 Outbox 解决"写数据 和 发消息 必须同生共死"。**

### 直觉理解

- 幂等：一个操作执行一次和执行十次，结果一样。付一次扣一次，付十次也只扣一次。
- Outbox：把"要发的消息"先写进数据库（和业务数据同一事务），再由后台接力发布。

### 深入原理（机制级）

#### 1. 幂等的完整实现（幂等键）

核心是**幂等键（idempotency key）**：客户端每次"逻辑同一"的请求带同一个 key，服务端记录 key → 结果，重复请求直接返回第一次的结果。

```typescript
// 幂等键的存储（Prisma）
// model IdempotencyKey {
//   key    String   @id
//   result String?          // 第一次执行的结果（序列化）
//   createdAt DateTime @default(now())
// }

async function pay(key: string, amount: number) {
  const existing = await db.idempotencyKey.findUnique({ where: { key } });
  if (existing) return JSON.parse(existing.result);   // 重复请求，返回旧结果

  const result = await doPayment(amount);              // 真正扣款（只执行一次）
  await db.idempotencyKey.create({ data: { key, result: JSON.stringify(result) } });
  return result;
}
```

关键机制：**幂等键让"至少一次"投递变成"恰好一次"的效果**。请求重试，第二次命中已存储的 key，不会重复执行扣款。

**幂等键从哪来？** 前端/客户端生成 UUID，同一个"业务操作"（如同一笔支付）复用同一个 key。这要求前端知道"这次重试和上次是同一件事"。

#### 2. 事务性 Outbox 的机制

问题：下单要"写订单"+"发消息"，但数据库和消息队列是两套系统，没法一个事务同时保证。

解法：**在同一个数据库事务里，把消息写到 outbox 表**：

```typescript
await db.$transaction(async (tx) => {
  await tx.order.create({ data: order });                 // 业务数据
  await tx.outbox.create({ data: { event: 'order.created', payload: JSON.stringify({ orderId }) } });  // 消息
});
```

后台一个接力（relay/dispatcher）进程定期扫描 outbox 表，把消息发队列，成功后标记已发送。

关键机制：**消息和业务数据在同一事务里落库**，所以两者一定一致（要么都有、要么都无）。发消息交给后台接力，即使发消息时崩溃，outbox 表记录还在，重启继续发。这是"最终一致性"的标准实现。

#### 3. Outbox 接力进程（完整实现）

```typescript
@Injectable()
export class OutboxRelay {
  constructor(private readonly prisma: PrismaService) {}

  @Interval(1000)   // 每秒扫一次
  async relay() {
    // 1. 取出未发送的消息
    const pending = await this.prisma.outbox.findMany({
      where: { sentAt: null },
      take: 100,
    });

    for (const msg of pending) {
      try {
        // 2. 发到队列（或直接处理）
        await this.publish(msg.event, JSON.parse(msg.payload));
        // 3. 标记已发送
        await this.prisma.outbox.update({ where: { id: msg.id }, data: { sentAt: new Date() } });
      } catch (e) {
        // 4. 发送失败，下轮重试（消息仍在 outbox 表里）
        this.logger.error('outbox 发送失败', e.stack);
      }
    }
  }
}
```

关键机制：接力进程"扫描未发送 → 发送 → 标记已发送"三步，任何一步崩溃，未标记的消息下轮继续发。**Outbox 保证"至少一次"投递，不保证"恰好一次"**——所以消息消费者还要幂等。

### 行业最佳实践怎么用

- **所有写接口（支付、下单、转账）用幂等键**，防"重复提交/重试导致重复扣款"。
- **跨系统通信（写库 + 发消息）一律用 Outbox**，不是"写完库直接发消息"。这是微服务篇（第 6 篇）Saga 的地基。
- **Outbox 接力进程独立、可重试、可监控**：扫描频率、积压量、失败重试都要监控，否则 outbox 表堆积成新故障点。
- NestJS 官方 `@nestjs/idempotency` 和 `@nestjs/outbox` 封装了这两件事。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **幂等 vs 事务** | 幂等管"重复执行"；事务管"多步原子性"。两者常配合。 |
| **Outbox vs 直接发消息** | Outbox 先把消息落库（和数据同事务）再异步发；直接发消息无法保证一致。 |
| **最终一致 vs 强一致** | 强一致=立即全局一致；最终一致=短暂不一致会收敛。Outbox 属最终一致。 |

## 灵魂拷问

**Q1：为什么"至少一次"投递 + 幂等 = "恰好一次"效果？**

消息系统通常保证"至少一次"（可能重复，但不丢）。重复投递时，幂等键让消费者识别"这个处理过了"，跳过重复。**两者叠加，得到"恰好一次"的业务效果——这是分布式系统最经典的设计。**

**Q2：为什么不能"写完库直接发消息"？**

因为数据库和消息队列是两套系统，没有跨系统原子事务。直接发消息总有"一个成功一个失败"的窗口。Outbox 把消息也变成"数据库里的一行数据"，用一个事务包住，才解决这个窗口。

**Q3：Outbox 是"最终一致"，用户会不会看到不一致？**

会，但窗口很短（接力进程扫描间隔，通常秒级）。对"下单后扣库存"这种场景，短暂不一致可接受，且比"强一致"（分布式事务）成本低得多。**最终一致用"短暂延迟"换"系统可用性和性能"。**

**Q4：Outbox 会不会重复发送消息？**

会。接力进程"发消息 → 标记已发送"之间崩溃，重启后又扫到未标记的消息，重复发送。**Outbox 保证"至少一次"，所以消费者必须幂等。**

## 最佳实践

**DO ✅**

- 支付/下单/转账等写接口用幂等键。
- 跨系统通信（写库+发消息）用 Outbox。
- Outbox 接力进程独立、可重试、可监控。

**DON'T ❌**

- 不要"写完库直接发消息"。
- 不要对非幂等操作盲目重试。
- 不要忽略 outbox 表积压监控。

## 代码实战

电商下单：幂等键 + 事务里写订单 + 写 outbox：

```typescript
// order.service.ts
@Injectable()
export class OrderService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrder(idempotencyKey: string, dto: CreateOrderDto) {
    // 1. 幂等：已处理过就返回旧结果
    const existing = await this.prisma.idempotencyKey.findUnique({ where: { key: idempotencyKey } });
    if (existing) return JSON.parse(existing.result);

    // 2. 事务里写订单 + 写 outbox 消息（同生共死）
    const order = await this.prisma.$transaction(async (tx) => {
      const o = await tx.order.create({ data: dto });
      await tx.outbox.create({
        data: { event: 'order.created', payload: JSON.stringify({ orderId: o.id }) },
      });
      await tx.idempotencyKey.create({ data: { key: idempotencyKey, result: JSON.stringify(o) } });
      return o;
    });

    return order;
  }
}
```

## 实操练习

1. 给 `labs/mall` 下单接口加幂等键（重复请求返回第一次结果）。
2. 把"下单 + 发 outbox 消息"放进同一事务，写接力进程扫描 outbox。

**验收标准：**

- [ ] 同一个幂等键调用两次，只产生一条订单
- [ ] 事务里 outbox 和订单同时写入，缺一个一起回滚
- [ ] 接力进程能把 outbox 消息发出并标记已发送
- [ ] 能说出"至少一次 + 幂等 = 恰好一次"的逻辑

## 踩坑与排障

**坑 1：Outbox 消息被重复发送**

- **症状**：接力进程扫描，消息发了好几次。
- **根因**：发完消息后"标记已发送"之前崩溃，重启又扫到未标记记录。
- **修复**：发消息 + 标记已发送也做幂等（消息唯一 ID 去重），或消费者侧幂等。

**坑 2：幂等键导致重复请求返回旧结果，但数据已变**

- **症状**：用户重试，拿到的是第一次的旧结果。
- **根因**：幂等键语义是"同一业务操作"，但客户端误用了同一个 key 表示"不同操作"。
- **修复**：key 的生成语义要正确——同一笔支付同一个 key，不同支付不同 key。

## 本章小结

- 幂等用幂等键，让重复请求不重复执行。
- Outbox 把消息和数据放进同一事务，保证同生共死。
- "至少一次 + 幂等 = 恰好一次"是分布式系统最经典设计。

**它在请求链上的位置**：幂等在请求入口拦截重复；Outbox 在"落库"这个点，把消息也纳入事务的原子范围。
