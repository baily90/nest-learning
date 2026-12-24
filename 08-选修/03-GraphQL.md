# 第47章：GraphQL

## 引言

电商的移动端要的商品字段和 Web 端不一样，还常常"一次请求要拿商品 + 评论 + 商家三个资源"。REST 要么返回冗余字段，要么前端发三次请求。

GraphQL 解决的是：**前端要什么字段、拿什么资源，由前端声明，一次请求拿全。** 这一章讲 NestJS 的 GraphQL：Code-first 怎么建、Query/Mutation 怎么写、两大坑（N+1 和复杂度）怎么防。

---

## 一句话直觉解释

GraphQL 解决"多端、复杂查询下，REST 接口过细或过粗"的问题——按需取数、一次拿全。

---

## @nestjs/graphql 是什么、怎么装

`@nestjs/graphql` 是 Nest 官方的 GraphQL 包。核心几个装饰器：

| 东西 | 是什么 |
|------|--------|
| `@ObjectType()` | 声明一个 GraphQL 对象类型（相当于"响应实体"） |
| `@Field()` | 声明对象的一个字段 |
| `@Resolver()` | 声明一个"解析器"（处理查询/变更） |
| `@Query()` | 声明一个查询（读） |
| `@Mutation()` | 声明一个变更（写） |
| `@Args()` | 取参数 |

```bash
npm i @nestjs/graphql @nestjs/apollo @apollo/server graphql
```

---

## 全景图：两种构建方式

Nest 用 `@nestjs/graphql`，两种方式：

| 方式 | 做法 | 适用 |
|------|------|------|
| **Code-first** | 用 TS 类/装饰器生成 schema | 主流，类型安全 |
| **Schema-first** | 先手写 SDL，再写 resolver | 已有 schema 或团队偏好 SDL |

本教程用 **Code-first**（TS 类型生成 schema）。

---

## 第一块：定义类型（ObjectType）

```typescript
import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class Product {
  @Field(() => Int)
  id: number;

  @Field()
  name: string;

  @Field(() => Int)
  price: number;
}
```

关键机制：`@ObjectType()` 定义一个 GraphQL 对象类型，`@Field()` 定义字段。TS 类型自动映射到 GraphQL 标量类型（number→Int/Float，string→String）。

---

## 第二块：写 Resolver（Query 和 Mutation）

```typescript
import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';

@Resolver(() => Product)
export class ProductResolver {
  constructor(private readonly service: ProductService) {}

  @Query(() => [Product])          // 查询：返回 Product 数组
  products() {
    return this.service.list(1, 10);
  }

  @Query(() => Product)            // 带参数查询
  product(@Args('id') id: number) {
    return this.service.findById(id);
  }

  @Mutation(() => Product)         // 变更：创建
  createProduct(@Args('input') input: CreateProductInput) {
    return this.service.create(input);
  }
}
```

关键机制：

- `@Query()` 定义查询（读），`@Mutation()` 定义变更（写）。
- `@Args('id')` 取参数，对应前端查询里的变量。
- 返回值类型用 `() => Product` 显式声明（GraphQL 需要知道返回什么类型）。

前端声明要什么：

```graphql
query {
  products { name price }   # 只要 name 和 price，不要其他字段
}
```

---

## 第三块：Subscription（实时订阅）

```typescript
import { Subscription } from '@nestjs/graphql';
import { PubSub } from 'graphql-subscriptions';

@Resolver(() => Product)
export class ProductResolver {
  @Subscription(() => Product)
  productCreated(@PubSub() pubSub: PubSub) {
    return pubSub.asyncIterator('productCreated');
  }
}
```

Subscription 是 GraphQL 的"实时推送"能力（类似 SSE/WebSocket），用于"商品创建了实时通知前端"这类场景。

---

## 第四块：两大坑——N+1 和复杂度

> **我的见解**：GraphQL 有两个"天生"的坑。**① N+1**：resolver 是"按字段"解析的——查 10 个商品，每个要解析 owner 字段，就发 10 次查用户，用 DataLoader 批量合并。**② 查询复杂度**：查询可被恶意构造得很重（深度嵌套、海量字段），要配查询复杂度和深度限制。**这俩不处理，GraphQL 接口分分钟被打挂。**

### N+1 的解法：DataLoader

```typescript
// 批量加载用户，替代"每个商品查一次用户"
const users = await userLoader.loadMany(productIds);
```

### 复杂度的解法：限制

```typescript
GraphQLModule.forRoot({
  // 限制查询深度和复杂度
  ...
});
```

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **Query vs Mutation vs Subscription** | Query 读；Mutation 写；Subscription 实时订阅。 |
| **Code-first vs Schema-first** | Code-first 用 TS 生成 schema；Schema-first 先写 SDL。 |
| **Resolver vs Controller** | Resolver 处理 GraphQL 查询；Controller 处理 REST 请求。 |

---

## 灵魂拷问

**Q1：GraphQL 一定比 REST 好吗？**

不是。GraphQL 的优势（按需取数）在多端复杂场景才值钱；代价是复杂度（缓存难、N+1、安全限制）。**简单场景 REST 更省事。选型看场景，不看时髦。**

**Q2：为什么 GraphQL 天然容易 N+1？**

因为 resolver 是"按字段"解析的——查 10 个商品，每个商品要解析 owner 字段，就发 10 次查用户。**DataLoader 把这些"单个查"合并成"批量查"。**

**Q3：为什么要限制查询复杂度？**

GraphQL 查询可被恶意构造得很重（深度嵌套、海量字段），一次请求打挂数据库。**配查询复杂度和深度限制，防止"一个查询拖垮整个服务"。**

---

## 最佳实践

**DO ✅**

- 多端、字段差异大、查询复杂用 GraphQL；简单 CRUD 用 REST。
- 用 DataLoader 防 N+1。
- 配查询复杂度和深度限制。

**DON'T ❌**

- 不要简单场景硬上 GraphQL。
- 不要忽略 N+1 和复杂度限制。

---

## 代码实战

完整的商品 GraphQL（ObjectType + Resolver + Mutation）：

```typescript
// product.model.ts
import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class Product {
  @Field(() => Int) id: number;
  @Field() name: string;
  @Field(() => Int) price: number;
}
```

```typescript
// product.resolver.ts
import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { Product } from './product.model';
import { ProductService } from './product.service';

@Resolver(() => Product)
export class ProductResolver {
  constructor(private readonly service: ProductService) {}

  @Query(() => [Product])
  products() {
    return this.service.list(1, 10);
  }

  @Query(() => Product)
  product(@Args('id') id: number) {
    return this.service.findById(id);
  }

  @Mutation(() => Product)
  createProduct(@Args('name') name: string, @Args('price') price: number) {
    return this.service.create({ name, price });
  }
}
```

---

## 实操练习

1. 给商品加 GraphQL：ObjectType + Query + Mutation。
2. 用 DataLoader 处理商品关联的"商家"字段（防 N+1）。

**验收标准：**

- [ ] 前端能按需查商品字段（只要 name 和 price）
- [ ] Mutation 能创建商品
- [ ] 关联查询用 DataLoader，无 N+1
- [ ] 能说清 Query/Mutation/Subscription 的区别

---

## 踩坑与排障

**坑：GraphQL 接口慢，排查发现 N+1**

- **症状**：列表查询发出大量 SQL，接口很慢。
- **根因**：resolver 对每个字段单独查，导致 N+1。
- **修复**：用 DataLoader 批量加载关联数据。

---

## 本章小结

- GraphQL 按需取数、一次拿全，适合多端复杂查询。
- Code-first 用 TS 类型生成 schema；Query/Mutation/Subscription 三种操作。
- 要防 N+1（DataLoader）和查询复杂度（限制）。

**它在请求链上的位置**：GraphQL 是请求链之外的"查询入口"——前端一次声明要什么，resolver 按需解析。

下一章讲 MCP Server：把后端能力暴露给 AI 助手。
