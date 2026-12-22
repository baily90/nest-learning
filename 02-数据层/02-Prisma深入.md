# 第15章：Prisma 深入

## 引言

选定了 Prisma 后，真正的坑才刚开始：关系怎么建、事务怎么开、为什么一个列表接口查出了 N+1 条 SQL 把数据库打挂、迁移在生产环境怎么安全地做。这一章把 Prisma 在电商项目里的核心用法讲透。

---

## 一句话直觉解释

Prisma 深入解决"如何用 Prisma 正确地建模关系、保证数据一致性、并让查询不拖垮数据库"。

---

## 第一块：关系建模

```prisma
model User {
  id     Int     @id @default(autoincrement())
  orders Order[]
}

model Order {
  id      Int    @id @default(autoincrement())
  userId  Int
  user    User   @relation(fields: [userId], references: [id])  // 一对多
  items   OrderItem[]
}

model Product {
  id    Int          @id @default(autoincrement())
  items OrderItem[]
}

model OrderItem {
  orderId   Int
  productId Int
  order     Order   @relation(fields: [orderId], references: [id])
  product   Product @relation(fields: [productId], references: [id])
  @@id([orderId, productId])   // 联合主键：多对多的中间表
}
```

关系类型：一对一（`@relation` 单边）、一对多（一边数组一边单数）、多对多（中间表 + 联合主键）。

---

## 第二块：事务的两种写法

```typescript
// 交互式事务：回调里可写业务逻辑
await prisma.$transaction(async (tx) => {
  const order = await tx.order.create({ data: { userId } });
  await tx.orderItem.createMany({ data: items });
});
```

```typescript
// 批处理事务：传操作数组，无业务逻辑，但更快
await prisma.$transaction([
  prisma.order.create({ data: { userId } }),
  prisma.orderItem.createMany({ data: items }),
]);
```

关键机制：交互式事务里**所有操作都用回调参数 `tx`**，别混用外层的 `prisma` 实例（外层不在事务里）。事务里的操作要么全成功要么全回滚。

---

## 第三块：N+1 查询与解法

```typescript
// ❌ 反例：查 10 个订单，再逐个查用户 = 11 条 SQL（N+1）
const orders = await prisma.order.findMany();
for (const o of orders) {
  const user = await prisma.user.findUnique({ where: { id: o.userId } });
}
```

```typescript
// ✅ 正例：include 一次查完 = 1~2 条 SQL
const orders = await prisma.order.findMany({ include: { user: true } });
```

N+1 = 查主表 1 条 SQL，再对每条记录发 1 条查关联，总共 N+1 条。数据量大时连接池被打满。**它是数据层第一大性能杀手，且是"上线后才爆"的静默问题。**

> **我的见解**：N+1 是"看起来没问题、上线就爆"的典型。小数据量下接口飞快，没人发现；数据量一上来，SQL 条数线性爆炸，连接池耗尽，服务雪崩。**排查接口慢，第一件事就是开 `log: ['query']` 看 SQL 条数是不是跟着数据量涨**——这是数据层排障的第一性原理。

---

## 第四块：迁移——dev vs 生产

```bash
# 开发：自动生成迁移 + 应用
npx prisma migrate dev --name add-order

# 生产：先审查生成的 SQL，再应用（不自动改）
npx prisma migrate deploy
```

关键机制：`migrate dev` 在开发用，自动生成 SQL 并应用；`migrate deploy` 在生产用，只应用已提交的迁移文件，**不生成新迁移**。生产迁移要人工审查（尤其是会锁表、丢数据的操作）。

---

## 第五块：复杂查询用 raw

```typescript
const top = await prisma.$queryRaw`
  SELECT "productId", COUNT(*) as cnt
  FROM "OrderItem"
  GROUP BY "productId"
  ORDER BY cnt DESC
  LIMIT 10
`;
```

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **交互式事务 vs 批处理事务** | 交互式 $transaction(fn) 用回调、可写逻辑；批处理 $transaction([...]) 传数组、更快但无逻辑。 |
| **include vs select** | include 加关联表；select 只选部分字段。 |
| **createMany vs 循环 create** | 前者一条 INSERT 插多条；后者 N 条。 |
| **migrate dev vs deploy** | dev 自动生成并应用；deploy 只应用已提交的迁移。 |

---

## 灵魂拷问

**Q1：为什么 N+1 是数据层第一大性能杀手？**

因为它是"静默"的——代码看起来没毛病，小数据量也正常，但数据量一上来，SQL 条数线性爆炸，连接池打满，服务雪崩。**它是"上线后才爆"的典型问题。**

**Q2：事务里能做耗时操作吗（发 HTTP）？**

不要。事务持有数据库锁和连接，事务越长，锁等待越久，越容易死锁。**事务里只做数据库操作，耗时 IO 放事务外**——这是"事务性 Outbox"（第 21 章）要解决的问题。

**Q3：include 是不是越多越好？**

不是。include 过多查出大量不必要数据（select 过宽），深层 include 生成复杂 JOIN。**只 include 真正需要的关联，用 select 控制字段。**

**Q4：为什么生产迁移要人工审查，不能 migrate dev 一把梭？**

因为迁移可能锁表、丢数据、改坏 schema。生产数据是命根子，任何 schema 变更都要先看生成的 SQL、评估影响，再在低峰期应用。**生产迁移是"运维操作"，不是"开发顺手"。**

---

## 最佳实践

**DO ✅**

- PrismaService 统一封装 + 生命周期钩子（OnModuleInit 连接、OnModuleDestroy 断开）。
- 关联查询用 include，跨表写用交互式事务（都用 tx）。
- 生产迁移 migrate deploy + 人工审查。

**DON'T ❌**

- 不要在循环里查数据库（N+1）。
- 不要在事务里做耗时 IO。
- 不要每次请求后 $disconnect（连接池失去意义）。

---

## 代码实战

电商下单（事务 + include + N+1 治理）：

```typescript
// prisma.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }
}
```

```typescript
// order.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Injectable()
export class OrderService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrder(userId: number, items: { productId: number; qty: number }[]) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({ data: { userId } });
      await tx.orderItem.createMany({
        data: items.map((i) => ({ ...i, orderId: order.id })),
      });
      return order;
    });
  }

  async listOrders(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: { include: { product: true } } },   // 一次查全，无 N+1
    });
  }
}
```

---

## 实操练习

1. 在 labs/mall 建 User / Order / OrderItem / Product 四个 model（含关系），跑迁移。
2. 实现 createOrder（事务）和 listOrders（include）。

**验收标准：**

- [ ] prisma migrate dev 成功，prisma studio 能看到四张表和关系
- [ ] 下单接口同时写 order 和 orderItem，其中一个失败整体回滚
- [ ] listOrders 开 log:['query'] 后，SQL 条数不随订单数线性增长（无 N+1）

---

## 踩坑与排障

**坑 1：事务里抛错但部分数据已写入**

- **症状**：事务回调抛错，但有一半数据写进去了。
- **根因**：事务里混用了外层的 prisma 实例（不是回调里的 tx）。
- **修复**：事务内所有操作都用 tx，别混用外层 prisma。

**坑 2：列表接口越来越慢，日志 SQL 爆炸**

- **症状**：订单列表接口，数据量大了以后响应飙到几秒。
- **根因**：循环里逐条查关联（N+1）。
- **修复**：用 include 一次查关联，或用 select 只查需要的字段。

---

## 本章小结

- 关系用 @relation 建模；跨表写用交互式事务 $transaction(fn)。
- N+1 是数据层第一大性能杀手，用 include 一次查关联。
- 生产迁移 migrate deploy + 人工审查；复杂查询用 $queryRaw。

**它在请求链上的位置**：数据层是请求链落库的最后一环，N+1 和事务处理不当，直接反映在接口延迟和数据一致性上。

下一章讲 Redis：给数据层加缓存，以及 Redis 这个"内存数据库"还能干什么。
