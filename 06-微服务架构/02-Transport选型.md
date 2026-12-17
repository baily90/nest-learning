# 第26章：Transport 选型

## 引言

上一章你知道 Transport 能换，但换成哪个？Redis、NATS、RabbitMQ、Kafka、gRPC，每个都说自己好。选错了，不是性能问题就是运维成本爆炸——Kafka 用在只有三个服务的小项目上，纯粹是给自己找罪受。

这一章讲**怎么选**：每个 Transport 的定位、优缺点、适用场景，最后给一张决策表。

## 核心概念

### 一句话说清它解决什么问题

**Transport 选型解决"微服务之间用什么通信"的问题——在可靠性、吞吐、延迟、运维成本之间权衡。**

### 直觉理解

没有最好的 Transport，只有最合适的。选型本质回答三个问题：**要不要可靠路由？吞吐多大？要同步还是异步？**

### 深入原理（机制级）

#### 各 Transport 定位

| Transport | 类型 | 核心特点 | 典型场景 |
|-----------|------|---------|---------|
| **TCP** | 点对点 | 最简单，开发调试 | 本地开发、单机测试 |
| **Redis** | Pub/Sub | 轻量，易上手 | 小型项目、快速起步 |
| **NATS** | 消息总线 | 轻量、云原生、低延迟 | 云原生、多服务事件 |
| **RabbitMQ** | 消息队列 | 路由强、可靠、有 DLQ | 企业级、需要可靠路由 |
| **Kafka** | 事件流 | 高吞吐、可回放 | 大数据量、事件溯源 |
| **gRPC** | RPC | 强类型、低延迟、同步 | 服务间同步强类型调用 |

#### RabbitMQ vs Kafka（最纠结的对比）

| 维度 | RabbitMQ | Kafka |
|------|----------|-------|
| 本质 | 消息队列（投递完就完） | 事件流（持久化可回放） |
| 消费模型 | 一个任务一个消费者 | 消费者组，可多组独立消费 |
| 路由 | exchange + binding，灵活 | 主题分区，简单 |
| 死信队列 | 原生支持 | 需自己实现 |
| 吞吐 | 中等（万级/秒） | 高（十万级/秒） |
| 回放 | 不支持 | 支持（消息保留，offset 回退） |

- **RabbitMQ** 擅长"任务分发"：一个任务被一个消费者处理，自带死信队列、重试、灵活路由。
- **Kafka** 擅长"事件流"：海量消息、多消费者独立消费、可回放历史。

#### 决策树

```text
需要"可靠分发任务、一个任务一个消费者、要死信队列"？
  ├─ 是 → RabbitMQ
  └─ 否 → 需要"海量事件、多消费者、回放历史"？
            ├─ 是 → Kafka
            └─ 否 → 同步强类型调用？
                      ├─ 是 → gRPC
                      └─ 否 → 小项目轻量 → Redis/NATS
```

#### 可靠性配置（RabbitMQ 为例）

```typescript
{
  transport: Transport.RMQ,
  options: {
    urls: ['amqp://localhost:5672'],
    queue: 'product_queue',
    queueOptions: { durable: true },      // 队列持久化（重启不丢）
    noAck: false,                          // 手动确认（处理完才 ack）
  },
}
```

关键机制：`durable: true` 队列持久化，`noAck: false` 手动确认——处理完才 ack，处理中崩溃消息重新投递。这是"可靠消息"的两个关键配置。

### 行业最佳实践怎么用

- **小项目/起步用 Redis 或 NATS**，别一上来 Kafka。复杂度是成本，不是资产。
- **需要可靠路由、死信队列、重试的（订单、支付）用 RabbitMQ**。最"企业级"的通用选择，也是官方 tutorial 用的。
- **高吞吐事件流、需要回放/事件溯源的用 Kafka**（埋点、日志、订单事件流）。
- **同步强类型调用用 gRPC，异步解耦用消息**。两者可并存。
- **靠 Transport 抽象，先选一个，需要再换**。别在选型上纠结太久——可替换性让选型从"生死决策"降级为"可逆决策"。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **消息队列 vs 事件流** | 队列=投递完就完（RabbitMQ）；事件流=持久化可回放（Kafka）。 |
| **Pub/Sub vs 队列** | Pub/Sub 广播给所有订阅者；队列一条消息一个消费者处理。 |
| **RPC vs 消息** | RPC 同步调用、等结果、强类型；消息异步、解耦、最终一致。 |

## 灵魂拷问

**Q1：为什么小项目不要上 Kafka？**

Kafka 的运维成本极高——集群、分区、副本、消费者组，一套下来比业务本身还复杂。三个服务的小项目用它，是"杀鸡用牛刀"，还背上巨大运维负担。**技术的复杂度必须是业务规模逼出来的，不是主动领的。**

**Q2：RabbitMQ 和 Kafka 到底怎么选？**

一句话：**"可靠分发任务、一个任务一个消费者、要死信队列"选 RabbitMQ；"海量事件、多消费者独立消费、要回放"选 Kafka。** 订单、支付、通知选 RabbitMQ；埋点、日志、事件溯源选 Kafka。

**Q3：为什么说"靠 Transport 抽象，别纠结选型"？**

因为 Nest 的 Transport 抽象让你**以后能换**。选错了，代价只是"改配置 + 重起中间件"，业务代码不动。正确做法：选最不费事的起步（Redis/RabbitMQ），真到瓶颈再评估换。**可替换性让选型可逆。**

**Q4：为什么可靠消息要 durable + noAck:false？**

durable 让队列重启不丢；noAck:false 让"处理完才确认"，处理中崩溃消息重新投递。**两者是"不丢消息"的基础配置，缺一个就可能丢。**

## 最佳实践

**DO ✅**

- 小项目 Redis/NATS，企业级可靠路由 RabbitMQ，事件流 Kafka，同步强类型 gRPC。
- 靠 Transport 抽象，先选后换。
- 订单/支付/通知类可靠消息用 RabbitMQ（durable + DLQ）。

**DON'T ❌**

- 不要小项目上 Kafka。
- 不要为炫技选复杂中间件。
- 不要在选型上纠结太久（可替换）。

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

## 实操练习

1. 把上一章的商品服务，分别用 Redis 和 RabbitMQ 跑一遍。
2. 改 RabbitMQ 后，给队列加 durable 和死信队列。

**验收标准：**

- [ ] 三种 transport（TCP/Redis/RabbitMQ）都能跑通，业务代码不动
- [ ] 能画出 RabbitMQ 和 Kafka 的定位对比（一句话）
- [ ] 能说出给电商订单服务选哪个 transport 及理由

## 踩坑与排障

**坑：RabbitMQ 消息丢失（重启后队列空了）**

- **症状**：RabbitMQ 重启后，未消费消息没了。
- **根因**：队列没设 durable: true，消息没持久化。
- **修复**：队列 durable: true，消息发送 persistent: true。**可靠消息的前提是持久化配置。**

## 本章小结

- 六种 Transport 各有定位：TCP 开发、Redis/NATS 轻量、RabbitMQ 可靠路由、Kafka 事件流、gRPC 强类型同步。
- 选型看"可靠性/吞吐/同步异步/运维成本"。
- 靠 Transport 抽象，选型可逆，别纠结。

**它在请求链上的位置**：Transport 是微服务跨进程通信的"路"——选哪条路，决定消息的可靠性、吞吐和运维成本。
