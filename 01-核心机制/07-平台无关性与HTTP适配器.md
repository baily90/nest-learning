# 第7章：平台无关性与 HTTP 适配器

## 引言

电商大促，下单接口 QPS 暴涨，Express 吞吐撑不住了。同事建议换 Fastify，性能更高。但你担心：换了底层 HTTP 框架，我写的 controller、守卫、拦截器是不是全要重写？

答案是：**不用重写**。这就是 NestJS 的"平台无关性"——业务代码写在一层抽象上，底层引擎（Express/Fastify/node:http）可替换。这一章讲清这层抽象，以及"什么时候该换、换的代价是什么"。

## 核心概念

### 一句话说清它解决什么问题

**平台无关性让你把业务代码和底层 HTTP 框架解耦，同一套代码能跑在 Express、Fastify 或 node:http 上。**

### 直觉理解

你写 controller 时用的是 `@Get()` 这种 Nest 自己的装饰器，从没直接碰 `app.get('/xxx')`。因为 Nest 在中间加了一层"适配器"，把 Nest 的路由声明翻译成具体框架的注册代码。

### 深入原理（机制级）

#### 1. 适配器是什么

Nest 默认用 Express，但这是**可插拔**的：

```typescript
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';

const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter(),   // 换成 Fastify
);
await app.listen(3000, '0.0.0.0');
```

默认（Express）不写 `adapter` 参数。换 Fastify 只装 `@nestjs/platform-fastify`，传一个 `FastifyAdapter`——controller/service/guard 一行不动。

#### 2. 为什么能做到

Nest 把"HTTP 能力"抽象成统一接口：

- `HttpAdapterHost` 提供 `getRequest/getResponse/getHttpServer`
- `ArgumentsHost.switchToHttp()` 屏蔽 Express 的 `req/res` 和 Fastify 的 `request/reply` 差异

你写的 controller 是"平台无关"的；只有当你**直接操作原始对象**（中间件里写 `req.body`）时，才和具体平台绑定。

#### 3. 三种引擎的性能与取舍

官方基准（Nest v12）：Nest on node:http 每秒请求数比裸 Fastify 少约 3%，比 Express 高约 50%。

| 引擎 | 生态 | 性能 | 何时选 |
|------|------|------|--------|
| Express | 最成熟，中间件最多 | 基准线 | 默认，生态优先 |
| Fastify | 较成熟 | 更高 | 性能敏感、高并发 |
| node:http | 零依赖 | 高（官方 NodeAdapter） | 极致轻量、边缘场景 |

#### 4. 什么会破坏平台无关性

平台无关的前提是"不直接碰原始 req/res"。以下写法会让代码绑定平台：

```typescript
// ❌ Express 专属：res.download、req.params 等
@Get('download')
download(@Res() res: Response) {
  return res.download('/path/to/file');   // Express 有，Fastify 没有
}

// ✅ 平台无关：用 Nest 抽象
@Get('download')
download(@Res() res: Response) {
  return res.sendFile('/path/to/file');   // Nest 统一封装
}
```

#### 5. Fastify 插件怎么注册

Fastify 的专有能力（文件上传、压缩）通过适配器注册插件：

```typescript
import multipart from '@fastify/multipart';

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
await app.register(multipart);   // 注册 Fastify 插件
```

### 行业最佳实践怎么用

- **默认 Express，性能瓶颈出现再换 Fastify**。业界成熟项目大多 Express 起步（生态最全），只有压测发现 HTTP 层是瓶颈才切 Fastify。**别为"更快"提前优化**——瓶颈往往在数据库，不在 HTTP 框架。
- **业务代码坚持用 Nest 抽象，不直接碰 req/res**。这样换引擎成本几乎为零。
- **需要 Fastify 专有插件时通过适配器 register 注入**，不在业务代码 import。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **@nestjs/platform-express vs @nestjs/platform-fastify** | 两个官方适配器包，装哪个就能用哪个引擎。 |
| **适配器 vs 业务代码** | 适配器是"引擎翻译层"；业务代码是"平台无关逻辑"。 |
| **create() vs createMicroservice()** | 前者起 HTTP 应用；后者起微服务（非 HTTP transport，第 6 篇讲）。 |

## 灵魂拷问

**Q1：既然 Fastify 更快，为什么官方默认 Express？**

因为 Express 中间件生态最全最成熟，兼容性最好，且对绝大多数应用 HTTP 层不是瓶颈。默认选"生态最稳"的，把"性能更优"留给需要的人——这是"正确默认值"设计。

**Q2：为什么说"瓶颈通常在数据库而不是 HTTP 框架"？**

一次请求的耗时大头通常是数据库查询、外部 API（几十到几百毫秒），而 HTTP 框架的序列化/路由开销是微秒级。框架快 50%，如果数据库占 99% 的时间，整体几乎不变。**优化要先 profiling，找真正的瓶颈。**

**Q3：怎么判断我的代码是不是真的"平台无关"？**

看有没有直接操作原始 req/res、有没有 import Express/Fastify 专属类型。有，就绑定了平台；没有，就能自由切换。**平台无关是"写出来的"，不是"默认的"。**

**Q4：切换 Fastify 有什么隐性成本？**

Express 的中间件生态不能直接用（要换 Fastify 等价物），文件上传要额外装 @fastify/multipart，某些 Express 专属 API 要改写。**切换不是零成本，只是"业务代码零成本"。**

## 最佳实践

**DO ✅**

- 业务代码用 Nest 装饰器和类型，不直接碰 req/res。
- 性能瓶颈出现时，用压测数据决定是否换 Fastify。
- 需要引擎专有能力时通过适配器 register 插件。

**DON'T ❌**

- 不要无脑上 Fastify（生态兼容成本可能超收益）。
- 不要在 controller 里 import Express 专属类型，破坏平台无关。
- 不要为"更快"提前优化，先用压测找真瓶颈。

## 代码实战

把电商项目切到 Fastify（完整流程）：

```bash
npm i @nestjs/platform-fastify
```

```typescript
// main.ts
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';

const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter(),
);
await app.listen(3000, '0.0.0.0');
```

验证：controller 代码不动，`curl http://localhost:3000/products` 仍返回商品列表。

## 实操练习

1. 给 `labs/mall` 装 @nestjs/platform-fastify，切到 Fastify，确认所有接口照常。
2. 故意写一个用 Express 专属 res.download 的接口，记录切 Fastify 后它为什么报错。
3. 用 autocannon 简单压测，对比两个引擎吞吐。

**验收标准：**

- [ ] 切到 Fastify 后，原有接口全部照常返回
- [ ] 能说出一个"用了 Express 专属 API 就切不过去"的具体例子
- [ ] 压测数据能对比两个引擎的吞吐（可选）

## 踩坑与排障

**坑 1：切 Fastify 后文件上传失效**

- **症状**：Express 下正常的上传接口，切 Fastify 后收不到文件。
- **根因**：Fastify 文件上传需额外装 @fastify/multipart 并注册，Express 的 multer 默认集成不适用。
- **修复**：npm i @fastify/multipart，创建应用后 app.register(multipart)。

**坑 2：用了 Express 专属 API，切不过去**

- **症状**：切 Fastify 后某接口报 `res.download is not a function`。
- **根因**：业务代码用了 Express 专属的 res.download 等 API，破坏了平台无关。
- **修复**：改用 Nest 统一封装（如 sendFile），或针对性适配。

## 本章小结

- Nest 通过适配器把业务代码和 HTTP 引擎解耦，Express/Fastify/node:http 可切换。
- 默认 Express，性能瓶颈出现再换 Fastify，业务代码坚持用 Nest 抽象。
- 平台无关的前提是"不直接碰原始 req/res"。

**它在请求链上的位置**：适配器是请求链的"最底层"——请求先被引擎接收，再被翻译成 Nest 能处理的上下文，才进入第 4 章那五个关卡。
