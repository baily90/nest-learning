# 第15章：Prisma 深入

## 引言

选定了 Prisma 后，真正的坑才刚开始：怎么接入、字段属性是什么意思、关系怎么建、关联查询怎么调、为什么一个列表接口查出了 N+1 条 SQL 把数据库打挂、迁移在生产环境怎么安全地做。这一章把 Prisma 在电商项目里的核心用法，从头到尾讲透。

---

## 全景图：一张图看懂 Prisma

```text
接入：schema.prisma → prisma generate → PrismaService（继承 PrismaClient + 生命周期钩子）
运行：schema 是单一数据源，客户端是生成的，类型安全
操作：create / findMany / findUnique / update / delete / $transaction
关系：一对多（数组）/ 一对一（@unique）/ 多对多（中间表 + @@id）
关联：include 一次查全，select 挑字段
事务：$transaction，多步原子性
```

---

## 第一块：如何接入 Prisma

### 第 1 步：安装

```bash
npm i prisma @prisma/client
npx prisma init   # 生成 prisma/schema.prisma 和 .env
```

两个包分工不同：

- **`prisma`**：开发时用的工具（`prisma migrate`、`prisma generate`、`prisma studio`）
- **`@prisma/client`**：运行时用的客户端（代码里 `prisma.user.findMany()` 那个 `prisma`）

### 第 2 步：写 schema（定义数据库表）

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id    Int    @id @default(autoincrement())
  email String @unique
  name  String
}
```

### 第 3 步：生成客户端 + 建表

```bash
npx prisma migrate dev --name init   # ① 根据 schema 建表 ② 生成客户端
```

### 第 4 步：在 Nest 里封装 PrismaService

```typescript
// prisma.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();      // 应用启动时连数据库
  }
  async onModuleDestroy() {
    await this.$disconnect();   // 应用关闭时断连接（优雅关闭，第 3 章）
  }
}
```

```typescript
// prisma.module.ts —— 全局模块，其他模块都能注入
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

> **我的见解**：接入的核心思想就一句话——**PrismaService 继承 PrismaClient，用生命周期钩子管理连接，做成全局模块到处注入**。这套"OnModuleInit 连接、OnModuleDestroy 断开"的模式，正是第 3 章讲的连接类资源的统一写法。

---

## 第二块：它是怎么运行的

Prisma 的运行机制，核心就一条：**schema 是唯一数据源，一切从它生成。**

```text
你写 schema.prisma（DSL 定义表结构）
        ↓ npx prisma generate
生成 Prisma Client（类型安全的查询客户端）
        ↓
你在代码里 prisma.user.findMany()，编译期就知道字段对不对
        ↓
运行时连数据库，执行 SQL
```

三个关键点：

1. **schema 是"单一数据源"**——表结构、字段、关系，全在这里定义。
2. **客户端是"生成"的**——改了 schema，要 `prisma generate` 重新生成。
3. **类型安全是招牌**——`prisma.user.findMany({ where: { emial: 'x' } })` 里 `emial` 拼错了，编译直接红。

---

## 第三块：字段属性（@id / @default / @relation）

这是读 schema 必须懂的三个标记。

### @id —— 主键（身份证号）

```prisma
model User {
  id    Int    @id          // id 是主键，唯一标识一个用户
  name  String
}
```

主键 = 每条记录的"身份证号"，靠它精确找到某一条。必须唯一，不能重复。

### @default(autoincrement()) —— 自动递增

```prisma
id    Int    @id @default(autoincrement())
```

意思是：**id 的值不用手动填，数据库自动 +1**。第一条 id=1，第二条 id=2……`autoincrement()` = "自动增长"，省得手动维护"下一个 id 是多少"。

### @relation(fields, references) —— 建立关联

```prisma
model Order {
  userId Int
  user   User @relation(fields: [userId], references: [id])
}
```

拆解 `@relation(fields: [userId], references: [id])`：

- `fields: [userId]` → "**我用 `userId` 这个字段来存外键**"
- `references: [id]` → "**这个外键指向 User 表的 `id` 字段**"

翻译成人话：**"Order 表的 userId 字段，存的是 User 表的 id，两者关联起来。"** 所以 `@relation` 就是告诉 Prisma："这两个字段是连着的，一个是我存的外键，一个是指向的对方主键。"

> **场景类比**：关系就是"我表里存了你表的主键 id"。订单表存了"用户 id"，就能通过这个 id 找到"这个订单是谁的"。

---

## 第四块：CRUD 操作

以一个 Product 为例：

```prisma
model Product {
  id    Int    @id @default(autoincrement())
  name  String
  price Int
}
```

### 增（create）

```typescript
const product = await prisma.product.create({
  data: { name: '键盘', price: 299 },
});
```

### 查（findMany / findUnique / findFirst）

```typescript
// 查所有
const all = await prisma.product.findMany();

// 按主键查一个
const one = await prisma.product.findUnique({
  where: { id: 1 },
});

// 按条件查（加 where）
const cheap = await prisma.product.findMany({
  where: { price: { lt: 100 } },   // price < 100
});
```

### 改（update）

```typescript
const updated = await prisma.product.update({
  where: { id: 1 },
  data: { price: 399 },
});
```

### 删（delete）

```typescript
const deleted = await prisma.product.delete({
  where: { id: 1 },
});
```

### 批量操作

```typescript
await prisma.product.createMany({
  data: [
    { name: '键盘', price: 299 },
    { name: '鼠标', price: 99 },
  ],
});
```

---

## 第五块：关系建模（重点）

电商的核心关系：**用户 → 订单 → 订单项 ← 商品**。这是一对多 + 多对多的经典组合。

### 一对多（最常见）

**一个用户有多个订单，一个订单属于一个用户。**

```prisma
model User {
  id     Int     @id @default(autoincrement())
  name   String
  orders Order[]          // "一"的一边，用数组（一个用户 → 多个订单）
}

model Order {
  id     Int  @id @default(autoincrement())
  userId Int
  user   User @relation(fields: [userId], references: [id])   // "多"的一边，用单数（一个订单 → 一个用户）
}
```

**规律**：
- "一"的一边（User）写 `orders Order[]`（数组，表示有多个）
- "多"的一边（Order）写 `user User @relation(...)`（单数，表示属于一个）
- **外键（userId）放在"多"的那边**

> **为什么外键放"多"这边？** 因为一个用户有多个订单，如果外键放 User 表，就得存"订单1的id、订单2的id、订单3的id..."（存不下）。反过来，每个订单只存"一个 userId"就够了。

> **"一"和"多" vs "数组"和"单数"，是反着对应的**，别搞混："一"的那一边（User，一个用户）用**数组** `Order[]` 表示"我有多个订单"；"多"的那一边（Order，多个订单）用**单数** `User` 表示"我属于一个用户"。记忆口诀：**"一"指向"多"（数组），"多"指向"一"（单数）。**

### 一对一

**一个用户有一个档案，一个档案属于一个用户。**

```prisma
model User {
  id      Int      @id @default(autoincrement())
  profile Profile?          // 单数 + 问号（可选）
}

model Profile {
  id     Int  @id @default(autoincrement())
  userId Int  @unique       // ← 关键：外键加 @unique
  user   User @relation(fields: [userId], references: [id])
}
```

**规律**：和一对多几乎一样，**唯一的区别是外键加 `@unique`**。`@unique` 保证"这个 userId 在 Profile 表里只能出现一次"——一个用户只能有一个档案。

### 多对多

**一个订单有多个商品，一个商品也在多个订单里。** 这需要**中间表**。

```prisma
model Order {
  id    Int         @id @default(autoincrement())
  items OrderItem[]          // 订单通过 OrderItem 关联商品
}

model Product {
  id    Int          @id @default(autoincrement())
  items OrderItem[]          // 商品也通过 OrderItem 关联订单
}

model OrderItem {            // ← 中间表，存两边的 id
  orderId   Int
  productId Int
  qty       Int
  order     Order   @relation(fields: [orderId], references: [id])
  product   Product @relation(fields: [productId], references: [id])
  @@id([orderId, productId])   // 联合主键：orderId + productId 一起当主键
}
```

**为什么多对多要中间表？** 因为两边都是"多"，外键放哪边都不对（订单表存不下多个商品 id，商品表存不下多个订单 id）。所以单独建中间表 OrderItem，每一行记录"某个订单里有某个商品"。`@@id([orderId, productId])` 是**联合主键**——两个字段合起来才唯一（单独哪个都会重复）。

### 一个关键认知：关系字段可以省略

**`orders Order[]` 这种数组侧的关系字段，是可选的，不写也行。** 因为：

1. 它**不落库**——不是数据库里真实的列，只是给 Prisma 做关联查询用的"导航"。
2. 它**默认不返回**——查用户不写 `include`，不会自动带出订单。
3. 真正必须的是 Order 那边的 `userId + @relation`（外键），这才是落库的。

```prisma
model User {
  id   Int    @id @default(autoincrement())
  name String
  // 不写 orders Order[]，完全可行
}
```

不写 `orders`，查订单直接去 Order 表按 userId 查：

```typescript
const orders = await prisma.order.findMany({ where: { userId: 5 } });
```

**记住：外键是关系的"实"（落库），数组字段是关系的"虚"（导航便利）。** 写不写，看你要不要从这一端 `include` 出去。

---

## 第六块：关联查询（include / select）

这是 Prisma 最好用的地方——**`include` 一次查全，不用手写 join**。

### 查订单 + 订单里的商品（嵌套 include）

```typescript
const orders = await prisma.order.findMany({
  include: {
    items: {                    // 订单的订单项
      include: {
        product: true,          // 订单项的商品
      },
    },
  },
});
```

一条查询，把"订单 → 订单项 → 商品"三层关系全查出来，嵌套的 JSON 结构。

### 反向查：用户的所有订单

```typescript
const user = await prisma.user.findUnique({
  where: { id: 5 },
  include: { orders: true },   // 这个用户的所有订单
});
```

### 只选部分字段（select）

```typescript
const users = await prisma.user.findMany({
  select: {
    id: true,
    name: true,
    // email 不写 = 不返回
  },
});
```

---

## 第七块：事务（$transaction）

### 交互式事务（可写业务逻辑）

```typescript
await prisma.$transaction(async (tx) => {
  const order = await tx.order.create({ data: { userId } });
  await tx.orderItem.createMany({ data: items });
});
```

### 批处理事务（更快，但无逻辑）

```typescript
await prisma.$transaction([
  prisma.order.create({ data: { userId } }),
  prisma.orderItem.createMany({ data: items }),
]);
```

关键机制：交互式事务里**所有操作都用回调参数 `tx`**，别混用外层的 `prisma` 实例（外层不在事务里）。事务里的操作要么全成功要么全回滚。

### 嵌套写入（一次创建订单 + 订单项）

```typescript
const order = await prisma.order.create({
  data: {
    userId: 5,
    items: {
      create: [                          // 嵌套创建订单项
        { productId: 1, qty: 2 },
        { productId: 2, qty: 1 },
      ],
    },
  },
});
```

---

## 第八块：N+1 查询与解法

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

## 第九块：迁移——dev vs 生产

```bash
# 开发：自动生成迁移 + 应用
npx prisma migrate dev --name add-order

# 生产：先审查生成的 SQL，再应用（不自动改）
npx prisma migrate deploy
```

关键机制：`migrate dev` 在开发用，自动生成 SQL 并应用；`migrate deploy` 在生产用，只应用已提交的迁移文件，**不生成新迁移**。生产迁移要人工审查（尤其是会锁表、丢数据的操作）。

---

## 第十块：复杂查询用 raw

```typescript
const top = await prisma.$queryRaw`
  SELECT "productId", COUNT(*) as cnt
  FROM "OrderItem"
  GROUP BY "productId"
  ORDER BY cnt DESC
  LIMIT 10
`;
```

ORM 覆盖 90% 场景，复杂报表、大批量聚合用 raw 兜底。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **交互式事务 vs 批处理事务** | 交互式 $transaction(fn) 用回调、可写逻辑；批处理 $transaction([...]) 传数组、更快但无逻辑。 |
| **include vs select** | include 加关联表；select 只选部分字段。 |
| **createMany vs 循环 create** | 前者一条 INSERT 插多条；后者 N 条。 |
| **migrate dev vs deploy** | dev 自动生成并应用；deploy 只应用已提交的迁移。 |
| **外键 vs 数组关系字段** | 外键（userId + @relation）落库、必须；数组字段（orders Order[]）不落库、可选、只做导航。 |
| **@id vs @@id** | @id 单字段主键；@@id 多字段联合主键（中间表用）。 |

---

## 灵魂拷问

**Q1：为什么 N+1 是数据层第一大性能杀手？**

因为它是"静默"的——代码看起来没毛病，小数据量也正常，但数据量一上来，SQL 条数线性爆炸，连接池打满，服务雪崩。**它是"上线后才爆"的典型问题。**

**Q2：事务里能做耗时操作吗（发 HTTP）？**

不要。事务持有数据库锁和连接，事务越长，锁等待越久，越容易死锁。**事务里只做数据库操作，耗时 IO 放事务外**——这是"事务性 Outbox"（第 36 章）要解决的问题。

**Q3：include 是不是越多越好？**

不是。include 过多查出大量不必要数据（select 过宽），深层 include 生成复杂 JOIN。**只 include 真正需要的关联，用 select 控制字段。**

**Q4：为什么生产迁移要人工审查，不能 migrate dev 一把梭？**

因为迁移可能锁表、丢数据、改坏 schema。生产数据是命根子，任何 schema 变更都要先看生成的 SQL、评估影响，再在低峰期应用。**生产迁移是"运维操作"，不是"开发顺手"。**

**Q5：定义关系字段（orders Order[]）会带来开销吗？**

不会。关系字段不落库、默认不查询，只有 `include` 才查。**真正的开销来自"误用 include 查多了"，不是"定义关系字段"本身。**

---

## 最佳实践

**DO ✅**

- PrismaService 统一封装 + 生命周期钩子（OnModuleInit 连接、OnModuleDestroy 断开）。
- 关联查询用 include，跨表写用交互式事务（都用 tx）。
- 生产迁移 migrate deploy + 人工审查。
- 查什么 include 什么，别为省事全 include。

**DON'T ❌**

- 不要在循环里查数据库（N+1）。
- 不要在事务里做耗时 IO。
- 不要每次请求后 $disconnect（连接池失去意义）。
- 不要为"关系字段开销"纠结（它不落库、零成本）。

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
- [ ] 能说清"一/多 vs 数组/单数"的反向对应关系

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

**坑 3：改了 schema，运行报表不存在或类型错**

- **症状**：改 schema 后，报 `The table does not exist` 或类型报错。
- **根因**：改 schema 没跑 migrate dev，或没重新 generate。
- **修复**：prisma migrate dev（生成迁移 + 更新客户端），再 prisma generate。

---

## 本章小结

- 接入靠 PrismaService 继承 PrismaClient + 生命周期钩子；schema 是单一数据源。
- 字段属性：@id 主键、@default(autoincrement()) 自增、@relation 建立关联（外键指向主键）。
- 关系：一对多（外键放多边）、一对一（外键 @unique）、多对多（中间表 + @@id）；数组关系字段可选。
- 关联查询用 include（防 N+1），select 挑字段；事务用 $transaction。
- 生产迁移 migrate deploy + 人工审查；复杂查询用 $queryRaw。

**它在请求链上的位置**：数据层是请求链落库的最后一环，N+1 和事务处理不当，直接反映在接口延迟和数据一致性上。

下一章讲 Redis：给数据层加缓存，以及 Redis 这个"内存数据库"还能干什么。
