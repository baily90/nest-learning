# 第8章：数据库与 ORM 选型

## 引言

电商要存商品、订单、用户。你打开 NestJS 文档的数据章节，官方列了六个选择：TypeORM、Drizzle、Sequelize、Prisma、MikroORM、Mongoose。选错了，后面几千行代码都建立在错误的地基上；换 ORM 的成本几乎等于重写数据层。

这一章不讲某个 ORM 的语法，讲**怎么选**——这是数据篇的第一个、也是唯一不能回头重来的决策点。

## 核心概念

### 一句话说清它解决什么问题

**ORM 解决"用面向对象的方式操作数据库"的问题——把表和行映射成类和对象，把 SQL 写成方法调用。**

### 直觉理解

没有 ORM，你得手写 SQL 字符串、手动处理结果集到对象的转换、手动拼动态查询条件。ORM 把这些封装起来，还顺带给你类型安全和迁移工具。

### 深入原理（机制级）

#### 1. ORM 的三个核心机制

1. **映射**：数据库表 ↔ 类、列 ↔ 字段，读写自动转换。
2. **查询构建**：链式 API 或类型安全 DSL 生成 SQL，而不是拼字符串。
3. **迁移**：schema 变更版本化，可回滚、可追溯。

不同 ORM 的差异，本质是**"离 SQL 多近"** 和 **"类型安全怎么做"** 的取舍：

| ORM | 风格 | 类型安全 | 生态 |
|-----|------|---------|------|
| **TypeORM** | 装饰器实体（类映射） | 一般 | Nest 官方包，历史最久 |
| **Prisma** | Schema-first（DSL）+ 生成客户端 | 最强 | 社区火爆，DX 最好 |
| **Drizzle** | SQL-first（贴近 SQL 的 TS API） | 强 | 新锐，SQL 派最爱 |
| **Sequelize** | 类映射，老牌 | 一般 | 老项目多 |
| **MikroORM** | 类映射，Unit of Work | 强 | 小众但设计好 |
| **Mongoose** | MongoDB ODM | 中 | 仅 MongoDB |

#### 2. 连接池（Connection Pool）——选型外必懂的概念

无论选哪个 ORM，底层都是**连接池**管理数据库连接：

```text
应用 ──> 连接池（持有 N 个连接）──> PostgreSQL
        ├ 连接 1（空闲）
        ├ 连接 2（使用中）
        └ 连接 3（空闲）
```

关键机制：数据库连接是昂贵的（TCP 握手 + 认证），所以维护一个连接池复用。**连接池大小是生产调优的关键参数**——太小了并发不够，太大了数据库扛不住（每个连接都占数据库内存）。

#### 3. 什么时候该放弃 ORM，直接写 SQL

ORM 覆盖 90% 场景，剩下 10%（复杂报表、大批量聚合、极致性能）ORM 生成的 SQL 可能不是最优。这时用 raw 查询兜底：

```typescript
// Prisma 的 raw 查询
const result = await prisma.$queryRaw`SELECT ... FROM orders GROUP BY ...`;
```

**ORM 和 raw SQL 不是二选一，是分工**——常规 CRUD 用 ORM，复杂查询下 raw。

### 行业最佳实践怎么用

- **PostgreSQL 是默认答案**。关系型场景（电商、订单、账户）主流选 PostgreSQL 而非 MySQL——事务更强、JSONB/扩展更丰富。
- **Prisma 是当前社区主流推荐**。Schema-first + 自动生成类型，前端/全栈团队上手最快，迁移体验最好。缺点重查询要下 $queryRaw。
- **Drizzle 适合 SQL 派**。想完全掌控 SQL、追求极致类型安全和轻量，选 Drizzle。
- **明确"已过时"的别选**：新项目不选 Sequelize（老项目维护才碰）；Mongoose 只在确定用 MongoDB 时。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **ORM vs ODM** | ORM 面向关系型数据库（表）；ODM 面向文档数据库（MongoDB collection）。Mongoose 是 ODM。 |
| **Schema-first vs Code-first** | Prisma 是 Schema-first（先写 schema 生成客户端）；TypeORM/Drizzle 是 Code-first（用代码定义模型）。 |
| **连接池 vs 单连接** | 连接池复用多个连接；单连接每次新建（性能差）。 |

## 灵魂拷问

**Q1：为什么"换 ORM"成本接近重写？**

因为数据层的写法（实体定义、查询方式、迁移、事务 API）每个 ORM 都不一样，且数据层被业务代码层层引用。**选型是数据篇唯一不能"先随便选、以后再换"的决定。** 所以花一章讲怎么选。

**Q2：类型安全到底值多少钱？**

值很多。类型安全的 ORM（Prisma/Drizzle）在编译期就抓到"字段名拼错""字段不存在""类型不匹配"，省掉大量运行时才暴露的数据库错误。团队协作时，生成的类型就是活文档。

**Q3：连接池大小设多少？**

经验值：PostgreSQL 一个实例的连接池通常 10~50。太小并发不够，太大数据库扛不住（每个连接占内存，PG 默认 max_connections=100）。**要压测调优，不是拍脑袋。**

**Q4：什么时候该放弃 ORM，直接写 SQL？**

复杂报表、大批量聚合、性能极致的查询。ORM 生成的 SQL 可能不是最优，用 $queryRaw 兜底。**ORM 覆盖 90%，剩下 10% 用 raw，不是非此即彼。**

## 最佳实践

**DO ✅**

- 新项目默认 PostgreSQL + Prisma。
- 数据层通过一个 Service（PrismaService）统一封装。
- 复杂查询用 raw SQL 兜底，连接池大小压测调优。

**DON'T ❌**

- 不要新项目选 Sequelize。
- 不要因为"只会 TypeORM"就拒绝了解 Prisma/Drizzle。
- 不要一个项目混用多个 ORM。

## 代码实战

本系列主线项目 `labs/mall` 的选型结论：**PostgreSQL + Prisma**。快速验证：

```bash
npm i prisma @prisma/client
npx prisma init
```

```prisma
// prisma/schema.prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL") }

model Product {
  id    Int    @id @default(autoincrement())
  name  String
  price Int
}
```

## 实操练习

1. 用 npx prisma init 在 `labs/mall` 初始化 Prisma，连上 docker-compose 的 PostgreSQL。
2. 写 Product model，跑通 prisma migrate dev。

**验收标准：**

- [ ] prisma migrate dev 成功建表
- [ ] prisma studio 能看到 Product 表
- [ ] 能口述：为什么选 PostgreSQL + Prisma（对比 TypeORM/Drizzle 各一句话）

## 踩坑与排障

**坑：Prisma 客户端版本和 schema 不同步**

- **症状**：改 schema 后运行报 `The table does not exist` 或类型报错。
- **根因**：改 schema 没跑 migrate dev，或没重新 generate。
- **修复**：prisma migrate dev（生成迁移 + 更新客户端），再 prisma generate。

## 本章小结

- ORM 的差异本质是"离 SQL 多近"和"类型安全怎么做"。
- 默认 PostgreSQL + Prisma；SQL 派选 Drizzle；新项目不碰 Sequelize。
- 连接池是生产调优关键；复杂查询用 raw 兜底。

**它在请求链上的位置**：数据层在请求链末端——service 处理业务后，调 ORM 把结果落库。
