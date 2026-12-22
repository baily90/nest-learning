# 第47章：GraphQL

## 引言

电商的移动端要的商品字段和 Web 端不一样，还常常"一次请求要拿商品 + 评论 + 商家三个资源"。REST 要么返回冗余字段，要么前端发三次请求。

GraphQL 解决的是：**前端要什么字段、拿什么资源，由前端声明，一次请求拿全。**

---

## 一句话直觉解释

GraphQL 解决"多端、复杂查询下，REST 接口过细或过粗"的问题——按需取数、一次拿全。

---

## Code-first 方式

Nest 用 `@nestjs/graphql`，两种方式：Code-first（TS 类型生成 schema）和 Schema-first（先写 SDL）。Code-first 更主流：

```typescript
@ObjectType()
export class Product {
  @Field() id: number;
  @Field() name: string;
  @Field() price: number;
}

@Resolver(() => Product)
export class ProductResolver {
  @Query(() => [Product])
  products() { return this.service.list(); }

  @Query(() => Product)
  product(@Args('id') id: number) { return this.service.findById(id); }

  @Mutation(() => Product)
  createProduct(@Args('input') input: CreateProductInput) {
    return this.service.create(input);
  }
}
```

前端声明要什么：

```graphql
query {
  products { name price }   # 只要 name 和 price，不要其他字段
}
```

---

## GraphQL 的两大坑：N+1 和复杂度

> **我的见解**：GraphQL 有两个"天生"的坑。**① N+1**：resolver 是"按字段"解析的——查 10 个商品，每个要解析 owner 字段，就发 10 次查用户，用 DataLoader 批量合并。**② 查询复杂度**：查询可被恶意构造得很重（深度嵌套、海量字段），要配查询复杂度和深度限制。**这俩不处理，GraphQL 接口分分钟被打挂。**

---

## 灵魂拷问

**Q1：GraphQL 一定比 REST 好吗？**

不是。GraphQL 的优势（按需取数）在多端复杂场景才值钱；代价是复杂度（缓存难、N+1、安全限制）。**简单场景 REST 更省事。选型看场景，不看时髦。**

**Q2：为什么 GraphQL 天然容易 N+1？**

因为 resolver 是"按字段"解析的——查 10 个商品，每个商品要解析 owner 字段，就发 10 次查用户。**DataLoader 把这些"单个查"合并成"批量查"。**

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

## 踩坑与排障

**坑：GraphQL 接口慢，排查发现 N+1**

- **症状**：列表查询发出大量 SQL，接口很慢。
- **根因**：resolver 对每个字段单独查，导致 N+1。
- **修复**：用 DataLoader 批量加载关联数据。

---

## 本章小结

- GraphQL 按需取数、一次拿全，适合多端复杂查询。
- Code-first 用 TS 类型生成 schema；要防 N+1 和查询复杂度。
