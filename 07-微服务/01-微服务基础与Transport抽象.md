# 第40章：微服务基础与 Transport 抽象

## 引言

电商单体跑不动了：用户、商品、订单、支付、通知全挤在一个应用里，改一行订单代码要整体发布，支付模块的 bug 能把整个系统拖垮。你决定拆微服务——但拆完之后，服务之间怎么通信？

NestJS 的杀手锏是 **Transport 抽象**：业务代码不关心底层用什么传输，Redis、NATS、RabbitMQ、Kafka、gRPC 随便换，代码几乎不动。这一章把它讲透——它是所有微服务章节的地基。

---

## 一句话直觉解释

Transport 抽象解决"微服务间通信方式可替换"——业务代码写在一套 message pattern 上，底层传输协议是插件，换协议只改启动配置。

---

## 全景图：微服务怎么通信

```text
订单服务（ClientProxy）── send('get-products') ──> 商品服务（@MessagePattern）
                                                    ↓
                                              返回商品列表
```

两个服务之间，一个发消息（客户端），一个收消息并处理（服务端）。它们之间跑的是 Redis 还是 RabbitMQ，由启动配置决定，业务代码不关心。

---

## @nestjs/microservices 是什么、怎么装

`@nestjs/microservices` 是 Nest 官方的微服务包，提供"非 HTTP 的通信能力"。核心几个东西：

| 东西 | 是什么 |
|------|--------|
| `NestFactory.createMicroservice()` | 创建一个微服务（监听消息，而非 HTTP 端口） |
| `Transport` | 枚举，列出所有支持的传输协议（TCP/Redis/RabbitMQ/Kafka/gRPC...） |
| `@MessagePattern()` / `@EventPattern()` | 装饰器，定义消息处理路由 |
| `ClientProxy` | 客户端抽象，用来 `send()/emit()` 调用别的服务 |
| `ClientsModule.register()` | 注册客户端（配置要连哪个服务） |

```bash
npm i @nestjs/microservices
```

---

## 第一块：创建一个微服务

### 和 HTTP 应用的区别

HTTP 应用用 `NestFactory.create()`，微服务用 `NestFactory.createMicroservice()`：

```typescript
import { NestFactory } from '@nestjs/core';
import { Transport, MicroserviceOptions } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.TCP,                    // 传输协议，可换
      options: { host: '0.0.0.0', port: 3001 },    // 协议相关配置
    },
  );
  await app.listen();
}
bootstrap();
```

关键机制：`createMicroservice` 返回的不是 HTTP 应用，而是一个"消息监听器"——它监听消息队列/端口，把消息路由到对应的 handler。

> **我的见解**：这是理解微服务的第一个关键点——**微服务不监听 HTTP 端口，监听消息**。HTTP 是"请求-响应"，微服务是"消息-处理"。虽然两者最终都是"收到东西、返回东西"，但协议完全不同。看懂这个，就不会奇怪"为什么微服务里没有 `@Controller('xxx')` 那样的 HTTP 路由"。

---

## 第二块：两种消息模式

微服务的"路由"靠两个装饰器，对应两种通信语义：

```typescript
import { Controller } from '@nestjs/common';
import { MessagePattern, EventPattern, Payload } from '@nestjs/microservices';

@Controller()
export class ProductController {
  // 请求-响应：要返回结果
  @MessagePattern('get-products')
  getProducts(@Payload() data: any) {
    return this.service.list();
  }

  // 事件：只通知，不返回
  @EventPattern('product-created')
  handleCreated(@Payload() data: { productId: number }) {
    this.service.onCreated(data.productId);
  }
}
```

| 模式 | 装饰器 | 客户端方法 | 语义 |
|------|--------|-----------|------|
| 请求-响应 | `@MessagePattern` | `send()` | 调用方等结果返回 |
| 事件 | `@EventPattern` | `emit()` | 发了就完，不等结果 |

### 怎么取消息里的数据

HTTP 里用 `@Body/@Param/@Query`，微服务里用 `@Payload()`：

```typescript
@MessagePattern('get-products')
getProducts(@Payload() data: { page: number }) {
  return this.service.list(data.page);
}
```

`@Payload()` 拿到的是消息体。还可以取整个消息上下文（`@Ctx()`，拿到 transport 特有的元数据，如 RabbitMQ 的 channel）。

> **我的见解**：`@MessagePattern` 和 `@EventPattern` 的选择，是微服务设计的第一决策。**要结果用 MessagePattern（send），只通知用 EventPattern（emit）**。选错了语义就乱了——把"通知"当成"请求"会白白等一个永远不来的响应，把"请求"当成"通知"会丢掉本应返回的结果。第 22 章讲的"队列 vs 事件"在这里再次出现，是同一个判断。

---

## 第三块：客户端调用（ClientProxy）

服务端暴露 pattern，客户端通过 `ClientProxy` 调用：

```typescript
// 注册客户端
import { ClientsModule, Transport } from '@nestjs/microservices';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'PRODUCT_SERVICE',
        transport: Transport.TCP,
        options: { port: 3001 },
      },
    ]),
  ],
})
export class OrderModule {}
```

```typescript
// 注入并调用
import { Inject, Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class OrderService {
  constructor(@Inject('PRODUCT_SERVICE') private readonly client: ClientProxy) {}

  async getProducts() {
    // send = 请求-响应，返回 Observable，用 firstValueFrom 转 Promise
    return firstValueFrom(this.client.send('get-products', {}));
  }

  async notifyCreated(productId: number) {
    // emit = 事件，不返回结果
    await this.client.emit('product-created', { productId });
  }
}
```

关键机制：`send()` 返回 `Observable`（微服务响应是异步流），用 `firstValueFrom` 转 Promise 拿第一个值。`emit()` 返回一个 `Observable`，但通常不关心它的值（它只表示"发送动作完成了"）。

### 三种调用方式的区别

| 方法 | 返回 | 用途 |
|------|------|------|
| `send(pattern, data)` | Observable（响应值） | 请求-响应，等结果 |
| `emit(pattern, data)` | Observable（发送确认） | 事件，不等结果 |
| `client.connect()` | Promise | 手动建立连接（通常框架自动连） |

---

## 第四块：序列化——消息怎么编码

消息在传输前要序列化成字节，收到后反序列化。Nest 默认 JSON，但可以自定义：

```typescript
// 自定义序列化器
const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
  transport: Transport.TCP,
  options: { port: 3001 },
  serializer: {
    serialize(value: any) { return JSON.stringify(value); },
    deserialize(value: any) { return JSON.parse(value); },
  },
});
```

自定义序列化器的典型场景：用 msgpack 等二进制格式减少传输体积。JSON 的"类型丢失"问题（Date 变字符串、BigInt 报错）在第 42 章详讲。

---

## 第五块：微服务里的守卫、管道、拦截器、过滤器

核心机制篇那套关卡，微服务里**一样存在**，只是通过 `switchToRpc()` 拿 RPC 上下文：

```typescript
import { UseGuards, UsePipes, UseInterceptors, UseFilters } from '@nestjs/common';

@UseGuards(RpcAuthGuard)          // 守卫：服务间鉴权
@UsePipes(new ValidationPipe())    // 管道：校验消息体
@UseInterceptors(RpcLoggingInterceptor)  // 拦截器：包装/日志
@UseFilters(RpcExceptionFilter)    // 过滤器：异常抛回调用方
@MessagePattern('get-products')
getProducts(@Payload() dto: GetProductsDto) {
  return this.service.list(dto);
}
```

关键机制：这些关卡在微服务里的执行顺序和 HTTP 完全一样（第 5 章那套），区别只在"上下文从 HTTP 换成 RPC"。守卫里用 `ctx.switchToRpc().getData()` 拿消息体，而不是 `switchToHttp().getRequest()`。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **微服务 vs HTTP 应用** | 微服务监听消息（createMicroservice）；HTTP 监听端口（create）。 |
| **@MessagePattern vs @EventPattern** | 前者请求-响应（要结果）；后者事件（不返回）。 |
| **send vs emit** | send 对应 MessagePattern，返回 Observable；emit 对应 EventPattern，不等结果。 |
| **@Payload vs @Body** | @Payload 取微服务消息体；@Body 取 HTTP 请求体。 |

---

## 灵魂拷问

**Q1：为什么说 Transport 抽象是 Nest 的杀手锏？**

因为别的框架大多绑定某个通信方式，换传输协议等于重写通信层。Nest 把传输协议做成插件，**业务代码和传输协议彻底解耦**。意味着：先 Redis 起步，规模大了换 Kafka，代码不动。**这和第 12 章"平台无关性"是同一个哲学——业务代码写在一层抽象上，底层可替换。**

**Q2：微服务之间为什么不能全用 HTTP 调？**

可以，但 HTTP 同步、紧耦合——A 调 B，B 挂了 A 就失败，还形成级联故障。消息队列异步、解耦——A 发消息给 B，B 挂了不影响 A，消息还能重试。**异步消息是微服务"容错"的关键。**

**Q3：拆微服务就一定是好事吗？**

不是。微服务带来分布式复杂度：网络不可靠、数据一致性、追踪、运维成本全上升。**拆之前先问"单体真的撑不住了吗"。** 很多团队"为微服务而微服务"，结果复杂度爆炸。拆的动机应该是业务和团队规模，不是跟风。

**Q4：send 返回 Observable 是什么意思？**

微服务响应是异步流，send 返回 Observable 而非直接值。用 firstValueFrom 转 Promise 拿第一个值。**这是微服务异步特性的体现——调用方要"订阅"结果。**

---

## 最佳实践

**DO ✅**

- 通信模式选对：要结果用 send（MessagePattern），只通知用 emit（EventPattern）。
- 业务代码依赖 Transport 抽象，不依赖具体队列 SDK。
- 拆微服务前先评估"是否真的需要拆"。
- pattern 字符串用常量定义，避免拼错。

**DON'T ❌**

- 不要微服务间全用同步 HTTP 强耦合。
- 不要为微服务而微服务。
- 不要在业务代码 import 具体队列 SDK（破坏 Transport 抽象）。

---

## 代码实战

拆出商品服务（TCP）+ 订单服务调用它：

```typescript
// product-service/src/main.ts
import { NestFactory } from '@nestjs/core';
import { Transport, MicroserviceOptions } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    { transport: Transport.TCP, options: { host: '0.0.0.0', port: 3001 } },
  );
  await app.listen();
}
bootstrap();
```

```typescript
// product-service/src/product.controller.ts
import { Controller } from '@nestjs/common';
import { MessagePattern, EventPattern, Payload } from '@nestjs/microservices';

@Controller()
export class ProductController {
  @MessagePattern('get-products')
  getProducts(@Payload() data: { page?: number }) {
    return [{ id: 1, name: '键盘', price: 299 }];
  }

  @EventPattern('product-created')
  handleCreated(@Payload() data: { productId: number }) {
    console.log('商品已创建', data.productId);
  }
}
```

```typescript
// order-service/src/app.module.ts —— 注册客户端
import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';

@Module({
  imports: [
    ClientsModule.register([
      { name: 'PRODUCT_SERVICE', transport: Transport.TCP, options: { port: 3001 } },
    ]),
  ],
})
export class OrderModule {}
```

```typescript
// order-service/src/order.service.ts —— 调用
import { Injectable, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class OrderService {
  constructor(@Inject('PRODUCT_SERVICE') private readonly client: ClientProxy) {}

  async getProducts() {
    return firstValueFrom(this.client.send('get-products', {}));
  }

  async notifyCreated(productId: number) {
    await this.client.emit('product-created', { productId });
  }
}
```

---

## 实操练习

1. 拆出两个微服务：商品服务（MessagePattern）和订单服务（调用商品服务）。
2. 先用 TCP transport 跑通，再换 Redis，验证业务代码不用改。

**验收标准：**

- [ ] 订单服务能通过 ClientProxy 拿到商品服务返回的数据
- [ ] 把 transport 从 TCP 换成 Redis，只改配置、业务代码不动
- [ ] 能说清 send 和 emit 的区别，以及为什么 send 返回 Observable

---

## 踩坑与排障

**坑 1：微服务没响应，报 pattern 不匹配**

- **症状**：客户端 send 后一直没返回，或报 pattern 不匹配。
- **根因**：两端 transport 配置不一致（一个 TCP 一个 Redis），或 pattern 字符串拼写不一致（'get-products' vs 'getProducts'）。
- **修复**：核对两端 transport 完全一致，pattern 字符串精确匹配（用常量定义避免拼错）。

**坑 2：send 后一直 pending，不返回**

- **症状**：`firstValueFrom(client.send(...))` 一直 await 不返回。
- **根因**：服务端的 pattern 没匹配上（拼写/大小写），或服务端 handler 抛了异常但没被 RPC 过滤器处理。
- **修复**：核对 pattern 字符串；确认服务端有对应的 @MessagePattern；异常用 RPC 过滤器抛回。

**坑 3：忘记 firstValueFrom，拿到的是 Observable**

- **症状**：调用 `client.send(...)` 后直接当数据用，结果是个 Observable 对象。
- **根因**：send 返回 Observable，不是直接值。
- **修复**：`firstValueFrom(this.client.send(...))` 转 Promise。

---

## 本章小结

- 微服务 = 用非 HTTP transport 的应用，核心是 Transport 抽象。
- @MessagePattern（请求-响应）+ send，@EventPattern（事件）+ emit 是两种消息模式。
- 业务代码依赖抽象，传输协议可替换；微服务的守卫/管道/拦截器/过滤器与 HTTP 同构。

**它在请求链上的位置**：微服务把"请求链"从"进程内"延伸到"跨进程"——一次调用变成跨服务的消息往返，Transport 抽象是这条跨进程链的底层管道。

下一章讲 Transport 选型：Redis/NATS/RabbitMQ/Kafka/gRPC 到底怎么选。
