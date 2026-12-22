# 第41章：Transport 选型

## 引言

上一章你知道 Transport 能换，但换成哪个？Redis、NATS、RabbitMQ、Kafka、gRPC，每个都说自己好。选错了，不是性能问题就是运维成本爆炸——Kafka 用在只有三个服务的小项目上，纯粹是给自己找罪受。

这一章讲**怎么选**：每个 Transport 的定位、优缺点、具体配置怎么写、适用场景，最后给一张决策表。

---

## 一句话直觉解释

Transport 选型解决"微服务之间用什么通信"——在可靠性、吞吐、延迟、运维成本之间权衡。没有最好，只有最合适。

---

## 全景图：六个候选

```text
同步（要立即结果）         异步（可容忍延迟）
├── gRPC（强类型）        ├── Redis（轻量，起步）
├── TCP（开发调试）        ├── NATS（云原生）
                          ├── RabbitMQ（可靠路由，企业级）
                          └── Kafka（高吞吐事件流）
```

---

## 逐个看：定位 + 配置 + 适用

### TCP —— 最简单的点对点

```typescript
{ transport: Transport.TCP, options: { host: '0.0.0.0', port: 3001 } }
```

- **特点**：无中间件，直连，最简单。
- **适用**：本地开发、单机测试、演示。**生产几乎不用**（没有持久化、没有负载均衡、没有重试）。

### Redis —— 轻量起步

```typescript
{ transport: Transport.REDIS, options: { host: 'localhost', port: 6379 } }
```

- **特点**：基于 Redis 的 Pub/Sub，轻量、易上手，你大概率已经有 Redis。
- **适用**：小型项目、快速起步、消息量不大。

> **我的见解**：Redis 是"最小的成本，最快的起步"。你已经为缓存/锁装了 Redis（第 16 章），微服务通信复用同一个 Redis，零额外运维。**但 Redis 的 Pub/Sub 是"发了就完"——消费者不在线时消息就丢了**。所以它适合"丢一条无所谓"的通知类消息，不适合订单/支付这种"一条都不能丢"的场景。

### NATS —— 云原生消息总线

```typescript
{ transport: Transport.NATS, options: { servers: ['nats://localhost:4222'] } }
```

- **特点**：轻量、低延迟、云原生，自带"至少一次"投递。
- **适用**：云原生、多服务事件、追求低延迟。

### RabbitMQ —— 可靠路由，企业级

```typescript
{
  transport: Transport.RMQ,
  options: {
    urls: ['amqp://localhost:5672'],
    queue: 'product_queue',
    queueOptions: { durable: true },   // 队列持久化（重启不丢）
    noAck: false,                       // 手动确认（处理完才 ack）
  },
}
```

- **特点**：路由强（exchange + binding）、可靠（持久化 + 确认）、原生死信队列。
- **适用**：订单、支付、通知这类"一条都不能丢、要可靠路由"的场景。**是官方 tutorial 用的，最"企业级"的通用选择。**

### Kafka —— 高吞吐事件流

```typescript
{ transport: Transport.KAFKA, options: { client: { brokers: ['localhost:9092'] } } }
```

- **特点**：高吞吐（十万级/秒）、可回放（消息保留，offset 回退）、多消费者组独立消费。
- **适用**：埋点、日志、事件溯源、海量事件流。

### gRPC —— 同步强类型 RPC

```typescript
{ transport: Transport.GRPC, options: { package: 'product', protoPath: 'product.proto' } }
```

- **特点**：强类型（protobuf）、低延迟、同步调用。
- **适用**：服务间需要同步、强类型的调用（如内部服务间查询）。

---

## RabbitMQ vs Kafka（最纠结的对比）

| 维度 | RabbitMQ | Kafka |
|------|----------|-------|
| 本质 | 消息队列（投递完就完） | 事件流（持久化可回放） |
| 消费模型 | 一个任务一个消费者 | 消费者组，可多组独立消费 |
| 死信队列 | 原生支持 | 需自己实现 |
| 吞吐 | 中等（万级/秒） | 高（十万级/秒） |
| 回放 | 不支持 | 支持（offset 回退） |

**一句话：**"可靠分发任务、一个任务一个消费者、要死信队列"选 RabbitMQ；"海量事件、多消费者独立消费、要回放"选 Kafka。

---

## 决策树

```text
需要"可靠分发任务、一个任务一个消费者、要死信队列"？
  ├─ 是 → RabbitMQ
  └─ 否 → 需要"海量事件、多消费者、回放历史"？
            ├─ 是 → Kafka
            └─ 否 → 同步强类型调用？
                      ├─ 是 → gRPC
                      └─ 否 → 小项目轻量 → Redis/NATS
```

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **消息队列 vs 事件流** | 队列=投递完就完（RabbitMQ）；事件流=持久化可回放（Kafka）。 |
| **Pub/Sub vs 队列** | Pub/Sub 广播给所有订阅者（Redis）；队列一条消息一个消费者（RabbitMQ）。 |
| **RPC vs 消息** | RPC 同步、等结果、强类型（gRPC）；消息异步、解耦、最终一致（RabbitMQ/Kafka）。 |

---

## 灵魂拷问

**Q1：为什么小项目不要上 Kafka？**

Kafka 的运维成本极高——集群、分区、副本、消费者组，一套下来比业务本身还复杂。三个服务的小项目用它，是"杀鸡用牛刀"，还背上巨大运维负担。**技术的复杂度必须是业务规模逼出来的，不是主动领的。**

**Q2：RabbitMQ 和 Kafka 到底怎么选？**

一句话：**"可靠分发任务、一个任务一个消费者、要死信队列"选 RabbitMQ；"海量事件、多消费者独立消费、要回放"选 Kafka。** 订单、支付、通知选 RabbitMQ；埋点、日志、事件溯源选 Kafka。

**Q3：为什么说"靠 Transport 抽象，别纠结选型"？**

因为 Nest 的 Transport 抽象让你以后能换。选错了，代价只是"改配置 + 重起中间件"，业务代码不动。**可替换性让选型可逆。** 正确做法：选最不费事的起步（Redis/RabbitMQ），真到瓶颈再评估换。

**Q4：为什么可靠消息要 durable + noAck:false？**

durable 让队列重启不丢；noAck:false 让"处理完才确认"，处理中崩溃消息重新投递。**两者是"不丢消息"的基础配置，缺一个就可能丢。**

---

## 最佳实践

**DO ✅**

- 小项目 Redis/NATS，企业级可靠路由 RabbitMQ，事件流 Kafka，同步强类型 gRPC。
- 靠 Transport 抽象，先选后换，别纠结太久。
- 订单/支付/通知类可靠消息用 RabbitMQ（durable + DLQ）。

**DON'T ❌**

- 不要小项目上 Kafka。
- 不要为炫技选复杂中间件。
- 不要在选型上纠结太久（可替换）。

---

## 代码实战

三种 transport 的启动配置对比（业务代码完全一样）：

```typescript
// TCP
{ transport: Transport.TCP, options: { port: 3001 } }

// Redis
{ transport: Transport.REDIS, options: { host: 'localhost', port: 6379 } }

// RabbitMQ（可靠消息）
{
  transport: Transport.RMQ,
  options: {
    urls: ['amqp://localhost:5672'],
    queue: 'product_queue',
    queueOptions: { durable: true },
    noAck: false,
  },
}

// Kafka
{
  transport: Transport.KAFKA,
  options: { client: { brokers: ['localhost:9092'] } },
}
```

---

## 实操练习

1. 把商品服务分别用 Redis 和 RabbitMQ 跑一遍。
2. 改 RabbitMQ 后，给队列加 durable 和死信队列。

**验收标准：**

- [ ] 三种 transport（TCP/Redis/RabbitMQ）都能跑通，业务代码不动
- [ ] 能画出 RabbitMQ 和 Kafka 的定位对比（一句话）
- [ ] 能说出给电商订单服务选哪个 transport 及理由

---

## 踩坑与排障

**坑：RabbitMQ 消息丢失（重启后队列空了）**

- **症状**：RabbitMQ 重启后，未消费消息没了。
- **根因**：队列没设 durable: true，消息没持久化。
- **修复**：队列 durable: true，消息发送 persistent: true。**可靠消息的前提是持久化配置。**

**坑：Redis 消息在消费者离线时丢了**

- **症状**：消费者服务重启期间，生产者发的消息没被消费。
- **根因**：Redis Pub/Sub 是"发了就完"，没有持久化和积压。
- **修复**：换成 RabbitMQ/Kafka（有持久化和积压），或用 BullMQ（基于 Redis 但做了持久化，第 23 章）。

---

## 本章小结

- 六种 Transport 各有定位：TCP 开发、Redis/NATS 轻量、RabbitMQ 可靠路由、Kafka 事件流、gRPC 强类型同步。
- 选型看"可靠性/吞吐/同步异步/运维成本"。
- 靠 Transport 抽象，选型可逆，别纠结。

**它在请求链上的位置**：Transport 是微服务跨进程通信的"路"——选哪条路，决定消息的可靠性、吞吐和运维成本。

下一章讲消息模式与序列化：消息传过去，数据怎么编码、异常怎么处理。
