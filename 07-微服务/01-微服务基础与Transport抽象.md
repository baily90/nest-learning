# 第40章：微服务基础与 Transport 抽象

## 引言

电商单体跑不动了：用户、商品、订单、支付、通知全挤在一个应用里，改一行订单代码要整体发布，支付模块的 bug 能把整个系统拖垮。你决定拆微服务——但拆完之后，服务之间怎么通信？HTTP？消息队列？还是 RPC？

NestJS 的杀手锏：**Transport 抽象**——业务代码不关心底层用什么传输，Redis、NATS、RabbitMQ、Kafka、gRPC 随便换，代码几乎不动。这一章讲清这个抽象，它是所有微服务章节的地基。

---

## 一句话直觉解释

Transport 抽象解决"微服务间通信方式可替换"——业务代码写在一套 message pattern 上，底层传输协议是插件。

---

## 第一块：微服务 = 用非 HTTP 的 transport

```typescript
import { NestFactory } from '@nestjs/core';
import { Transport, MicroserviceOptions } from '@nestjs/microservices';

const app = await NestFactory.createMicroservice<MicroserviceOptions>(
  AppModule,
  { transport: Transport.TCP },   // 默认 TCP，可换 Redis/NATS/RabbitMQ...
);
await app.listen();
```

---

## 第二块：两种消息模式

```typescript
@Controller()
export class ProductController {
  @MessagePattern('get-products')     // 请求-响应：要返回结果
  getProducts() { return this.service.list(); }

  @EventPattern('product-created')    // 事件：只通知，不返回
  handleCreated(data: any) { this.service.onCreated(data); }
}
```

| 模式 | 装饰器 | 客户端方法 | 语义 |
|------|--------|-----------|------|
| 请求-响应 | `@MessagePattern` | `send()` | 调用方等结果返回 |
| 事件 | `@EventPattern` | `emit()` | 发了就完，不等结果 |

---

## 第三块：客户端调用（ClientProxy）

```typescript
@Module({
  imports: [
    ClientsModule.register([
      { name: 'PRODUCT_SERVICE', transport: Transport.TCP, options: { port: 3001 } },
    ]),
  ],
})
export class OrderModule {}

// 注入客户端
constructor(@Inject('PRODUCT_SERVICE') private readonly client: ClientProxy) {}

// send = 请求-响应（返回 Observable，用 firstValueFrom 转 Promise）
const products = await firstValueFrom(this.client.send('get-products', {}));

// emit = 事件（不返回结果）
await this.client.emit('product-created', data);
```

关键机制：`send()` 返回 `Observable`（因为微服务响应是异步流），用 `firstValueFrom` 转成 Promise 拿第一个值。

> **我的见解**：Transport 抽象是 Nest 微服务最值钱的设计。别的框架大多绑定某个通信方式，换传输协议等于重写通信层；Nest 把传输协议做成插件，**业务代码和传输协议彻底解耦**。意味着：先 Redis 起步，规模大了换 Kafka，代码不动。**这和第 12 章"平台无关性"是同一个哲学——业务代码写在一层抽象上，底层可替换。**

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **微服务 vs 单体** | 单体=一个应用装所有功能；微服务=按业务拆多个独立应用。 |
| **@MessagePattern vs @EventPattern** | 前者请求-响应（要结果）；后者事件（不返回）。 |
| **send vs emit** | send 对应 MessagePattern，emit 对应 EventPattern。 |

---

## 灵魂拷问

**Q1：为什么说 Transport 抽象是 Nest 的杀手锏？**

因为别的框架大多绑定某个通信方式，换传输协议等于重写通信层。Nest 把传输协议做成插件，业务代码和传输协议彻底解耦。**先 Redis 起步，规模大了换 Kafka，代码不动。**

**Q2：微服务之间为什么不能全用 HTTP 调？**

可以，但 HTTP 同步、紧耦合——A 调 B，B 挂了 A 就失败，还形成级联故障。消息队列异步、解耦——A 发消息给 B，B 挂了不影响 A，消息还能重试。**异步消息是微服务"容错"的关键。**

**Q3：拆微服务就一定是好事吗？**

不是。微服务带来分布式复杂度：网络不可靠、数据一致性、追踪、运维成本全上升。**拆之前先问"单体真的撑不住了吗"。** 很多团队"为微服务而微服务"，结果复杂度爆炸。

**Q4：send 返回 Observable 是什么意思？**

微服务响应是异步流，send 返回 Observable 而非直接值。用 firstValueFrom 转 Promise 拿第一个值。**这是微服务异步特性的体现——调用方要"订阅"结果。**

---

## 最佳实践

**DO ✅**

- 通信模式选对：要结果用 send，只通知用 emit。
- 业务代码依赖 Transport 抽象，不依赖具体队列 SDK。
- 拆微服务前先评估"是否真的需要拆"。

**DON'T ❌**

- 不要微服务间全用同步 HTTP 强耦合。
- 不要为微服务而微服务。
- 不要在业务代码 import 具体队列 SDK。

---

## 代码实战

拆出商品服务（TCP）+ 订单服务调用它：

```typescript
// product-service/main.ts
const app = await NestFactory.createMicroservice<MicroserviceOptions>(
  AppModule,
  { transport: Transport.TCP, options: { host: '0.0.0.0', port: 3001 } },
);
await app.listen();
```

```typescript
// product-service/product.controller.ts
@Controller()
export class ProductController {
  @MessagePattern('get-products')
  getProducts() { return [{ id: 1, name: '键盘', price: 299 }]; }
}
```

```typescript
// order-service 调用商品服务
@Injectable()
export class OrderService {
  constructor(@Inject('PRODUCT_SERVICE') private readonly client: ClientProxy) {}

  async getProducts() {
    return firstValueFrom(this.client.send('get-products', {}));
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

**坑：微服务没响应，报 pattern 不匹配**

- **症状**：客户端 send 后一直没返回，或报 pattern 不匹配。
- **根因**：两端 transport 配置不一致（一个 TCP 一个 Redis），或 pattern 字符串拼写不一致。
- **修复**：核对两端 transport 完全一致，pattern 字符串精确匹配（用常量定义避免拼错）。

---

## 本章小结

- 微服务 = 用非 HTTP transport 的应用，核心是 Transport 抽象。
- @MessagePattern（请求-响应）和 @EventPattern（事件）是两种消息模式。
- 业务代码依赖抽象，传输协议可替换。

**它在请求链上的位置**：微服务把"请求链"从"进程内"延伸到"跨进程"——一次调用变成跨服务的消息往返。

下一章讲 Transport 选型：Redis/NATS/RabbitMQ/Kafka/gRPC 怎么选。
