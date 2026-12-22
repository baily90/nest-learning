# 附录 D：一三方包清单（Batteries Included）

> NestJS 官方维护的一三方包，覆盖后端大多数需求。按主题分类，标注对应章节。

## 框架与基础

| 包 | 用途 | 对应章节 |
|----|------|---------|
| @nestjs/config | 配置管理 | 第 18 章 |
| @nestjs/schedule | 定时任务 | 第 24 章 |
| @nestjs/event-emitter | 进程内事件 | 第 24 章 |
| @nestjs/cache-manager | 缓存 | 第 17 章 |

## 安全

| 包 | 用途 | 对应章节 |
|----|------|---------|
| @nestjs/jwt | JWT 签发/验证 | 第 20 章 |
| @nestjs/throttler | 限流 | 第 29 章 |
| @nestjs/csrf | CSRF 防护 | 第 29 章 |

## 数据

| 包 | 用途 | 对应章节 |
|----|------|---------|
| @nestjs/typeorm | TypeORM 集成 | 第 14 章 |
| @nestjs/mongoose | MongoDB ODM | 第 14 章 |
| prisma | Prisma ORM | 第 15 章 |

## 通信与任务

| 包 | 用途 | 对应章节 |
|----|------|---------|
| @nestjs/bull | BullMQ 队列 | 第 23 章 |
| @nestjs/microservices | 微服务 Transport | 第 40~42 章 |
| @nestjs/websockets | WebSocket | 第 45 章 |
| @nestjs/graphql | GraphQL | 第 47 章 |

## 可靠性

| 包 | 用途 | 对应章节 |
|----|------|---------|
| @nestjs/resilience | 重试/超时/熔断 | 第 35 章 |
| @nestjs/idempotency | 幂等 | 第 36 章 |
| @nestjs/outbox | 事务性 Outbox | 第 36 章 |
| @nestjs/workflows | 持久化工作流 | 第 37 章 |
| @nestjs/locks | 分布式锁 | 第 38 章 |
| @nestjs/terminus | 健康检查 | 第 38 章 |

## 可观测与 AI

| 包 | 用途 | 对应章节 |
|----|------|---------|
| @nestjs/observe | 可观测性（OpenTelemetry） | 第 39 章 |
| @nestjs/ai | AI 集成 | 第 49 章 |
| @nestjs/mcp | MCP Server | 第 48 章 |

> 完整清单以官方 docs.nestjs.com/faq/batteries-included 为准。
