# 第16章：Redis 深入

## 引言

电商的商品列表每秒钟被几万人刷新，每次都查数据库，数据库 QPS 打满。加个 Redis 缓存，接口从 80ms 降到 3ms。

但 Redis 不只是"缓存"。它是电商项目里最常用的中间件之一：缓存、分布式锁、限流、排行榜、消息队列——全都用它。这一章先把 Redis 本身讲透：它是什么、为什么快、有哪些数据结构、能干什么，为后面缓存、队列、锁三章打地基。

---

## 一句话直觉解释

Redis 是一个**基于内存**的键值数据库——数据存在内存里，所以比存在磁盘上的 PostgreSQL 快几个数量级。

---

## 为什么快：内存 + 单线程 + IO 多路复用

| 特性 | 说明 |
|------|------|
| **内存存储** | 数据在 RAM，不在磁盘，读写是微秒级 |
| **单线程** | 命令串行执行，无锁、无上下文切换开销 |
| **IO 多路复用** | 一个线程同时监听多个连接，高并发不靠多线程 |

> **我的见解**：新手常问"Redis 单线程为什么还这么快？"——因为它要处理的是"内存读写"这种极快的操作，瓶颈在**网络 IO** 而不是 CPU，所以单线程 + IO 多路复用就够了。**多线程反而引入锁和切换开销**。但注意：Redis 6.0 之后在"网络读请求"上引入了多线程，核心命令执行仍是单线程。这个细节面试常考。

---

## 核心数据结构：每种配一个电商场景

Redis 有五种核心数据结构，每种都对应一类典型业务场景：

| 数据结构 | 是什么 | 电商典型场景 |
|---------|--------|-------------|
| **String** | 键值对，值是一个字符串 | 缓存、计数器（库存）、限流计数 |
| **Hash** | 键 → 字段 → 值 | 购物车（用户ID → 商品ID → 数量） |
| **List** | 有序列表（可头尾插入） | 消息队列、最新 N 条记录 |
| **Set** | 无序集合（去重） | 去重（秒杀防重复）、共同好友 |
| **Sorted Set** | 有序集合（按分数排序） | 排行榜（销量榜）、延迟队列 |

```bash
# String：缓存
SET product:1 '{"name":"键盘","price":299}'
GET product:1

# Hash：购物车
HSET cart:1001 商品A 2 商品B 1
HGETALL cart:1001

# List：最新订单
LPUSH recent:orders 1001 1002 1003
LRANGE recent:orders 0 9

# Set：秒杀去重
SADD seckill:users 1001 1002
SISMEMBER seckill:users 1001   # 是否已参与

# Sorted Set：销量排行榜
ZADD rank:sales 999 商品A 888 商品B
ZREVRANGE rank:sales 0 9   # 销量前 10
```

---

## 持久化：Redis 重启会丢数据吗？

默认 Redis 数据在内存，重启会丢。但有两套持久化机制：

| 机制 | 原理 | 特点 |
|------|------|------|
| **RDB** | 定时快照整个数据集 | 恢复快、可能丢最近一段 |
| **AOF** | 记录每条写命令日志 | 丢失少、文件更大 |

> **我的见解**：关键认知是**"缓存不用持久化，做锁/队列才要考虑"**。缓存丢了，重新查库重建就行；但分布式锁、任务队列这种"丢了会出事"的数据，必须开持久化（通常 RDB + AOF 都开）。**用 Redis 前先想清楚：这数据丢了会不会出事？** 会出事才配持久化。

---

## 过期与淘汰

```bash
SET session:token "abc" EX 3600   # 10 分钟后过期
TTL session:token                # 查看剩余时间
```

内存满了怎么办？Redis 有淘汰策略：`allkeys-lru`（淘汰最久没用）、`volatile-ttl`（淘汰最快过期的）等。生产上缓存通常用 `allkeys-lru`。

---

## Redis 能干什么：一张全景图

| 用途 | 对应章节 | 用的数据结构 |
|------|---------|-------------|
| **缓存** | 第 17 章 | String / Hash |
| **分布式锁** | 第 24 章 | String（SET NX EX） |
| **限流** | 第 20 章 | String（计数器 + 过期） |
| **消息队列** | 第 18 章 | List / Stream |
| **排行榜** | 本章 | Sorted Set |

---

## 在 Nest 里怎么接

```bash
npm i redis
```

```typescript
import { createClient } from 'redis';

const client = createClient({ url: 'redis://localhost:6379' });
await client.connect();

await client.set('key', 'value');
const value = await client.get('key');
```

更推荐的方式是用 `@nestjs/cache-manager` 的 redis store（第 17 章详讲），或者封装成一个 `RedisService`（实现 OnModuleInit/OnModuleDestroy，第 3 章的范式）。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **Redis vs PostgreSQL** | Redis 内存、键值、快但容量小；PG 磁盘、关系型、慢但持久可靠。 |
| **缓存 vs 数据库** | 缓存是"数据库的快照/加速层"，数据源仍是数据库。 |
| **RDB vs AOF** | RDB 快照恢复快但丢数据；AOF 日志丢得少但文件大。 |

---

## 灵魂拷问

**Q1：Redis 为什么快？三个原因各是什么？**

内存存储（微秒级读写）、单线程（无锁无切换）、IO 多路复用（一个线程管多个连接）。**核心是"内存"，另外两个是锦上添花。**

**Q2：什么数据该放 Redis，什么不该放？**

读多写少、能容忍丢失/短暂不一致的放 Redis（缓存、排行榜）；强一致的（订单、余额）不放。**判断标准：这数据丢了会不会出事、能不能容忍短暂不一致。**

**Q3：Redis 挂了会怎样？怎么防？**

缓存场景：挂了就查库，性能下降但不丢数据（缓存可重建）。锁/队列场景：可能出事故，所以要持久化 + 主从/哨兵高可用。**把 Redis 当"可丢的加速层"还是"不可丢的核心存储"，决定了你要不要高可用。**

---

## 最佳实践

**DO ✅**

- 缓存用 String/Hash，排行榜用 Sorted Set，去重用 Set。
- 关键数据（锁、队列）开持久化；缓存可不持久化。
- 封装 RedisService 走 OnModuleInit/OnModuleDestroy。

**DON'T ❌**

- 不要把强一致数据放 Redis。
- 不要无脑持久化所有数据（缓存持久化浪费性能）。
- 不要用 Redis 当"唯一数据源"存关键业务数据。

---

## 代码实战

一个封装好的 RedisService：

```typescript
// redis.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: RedisClientType;

  async onModuleInit() {
    this.client = createClient({ url: 'redis://localhost:6379' });
    await this.client.connect();
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  async get(key: string) {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number) {
    if (ttlSeconds) {
      return this.client.set(key, value, { EX: ttlSeconds });
    }
    return this.client.set(key, value);
  }

  async del(key: string) {
    return this.client.del(key);
  }
}
```

---

## 实操练习

1. 用 docker-compose 起 Redis（第 0 章已配），连上并 set/get 一个 key。
2. 用 Sorted Set 实现一个商品销量排行榜，存 5 个商品，取前 3。
3. 观察：设 EX 过期后，key 自动消失。

**验收标准：**

- [ ] redis-cli 能 set/get，能 TTL 查看过期
- [ ] 排行榜能按销量排序取前 3
- [ ] 能说清五种数据结构各自适合什么电商场景
- [ ] 能说清"什么数据该放 Redis、什么不该放"

---

## 踩坑与排障

**坑：Redis 数据重启后丢了**

- **症状**：重启 Redis 后，缓存/锁/队列数据全没了。
- **根因**：没开持久化（RDB/AOF）。
- **修复**：关键数据开持久化；缓存类数据接受"丢失可重建"。

**坑：内存满了，写入报错**

- **症状**：Redis 报 OOM，写入失败。
- **根因**：内存超上限，且没配淘汰策略。
- **修复**：设 maxmemory + 淘汰策略（缓存用 allkeys-lru）。

---

## 本章小结

- Redis 是内存键值数据库，快在内存 + 单线程 + IO 多路复用。
- 五种数据结构（String/Hash/List/Set/SortedSet）各配电商场景。
- 判断"什么数据放 Redis"：读多写少、能容忍丢失/不一致的才放。

**它在请求链上的位置**：Redis 在 service 层之前拦截——命中缓存时，请求根本不会走到数据库，这是它能大幅提速的原因。

下一章讲缓存：怎么用 Redis 给商品列表加速，以及缓存穿透/击穿/雪崩三大经典问题。
