# 第2章：Provider 作用域与生命周期

## 引言

电商多租户改造后，出过一个"串号"事故：请求 A 把租户 ID 写进一个共享的 `TenantService`，还没处理完，请求 B 又写了进去，结果用户看到了别人租户的数据。这是**作用域没搞对**导致的典型并发 bug。

另一个事故：应用重启发布，直接 kill 进程，几十个正在处理的订单请求瞬间中断，订单写一半丢了。这是**没做优雅关闭**。

这两个问题，一个关于"实例活多久"，一个关于"生命周期钩子"。这一章讲透。

## 核心概念

### 一句话说清它解决什么问题

**作用域回答"一个 provider 的实例活多久、被多少人共享"；生命周期钩子回答"它在启动/关闭的哪个时间点该做哪些事"。**

### 直觉理解

第 1 章说默认单例是"每模块一份"。但有些东西天生不能共享：租户 ID、请求 ID 这种"跟着请求走"的上下文，必须每个请求一份。作用域就是给这些"例外"开的口子。

### 深入原理（机制级）

#### 1. 三种作用域

| 作用域 | 实例数 | 何时创建 | 典型用途 |
|--------|--------|---------|---------|
| `DEFAULT` | 每模块一份（单例） | 首次被依赖时创建一次 | 绝大多数 provider |
| `REQUEST` | 每个 HTTP 请求一份 | 每个请求进来时创建 | 请求级上下文（租户/用户/requestId） |
| `TRANSIENT` | 每次注入一份 | 每次被注入时创建 | 每次都要全新状态的场景 |

声明方式：

```typescript
@Injectable({ scope: Scope.REQUEST })
export class TenantService {
  tenantId: string;
}
```

#### 2. 作用域传染（Scope Propagation）

这是最容易被忽略的机制：**作用域会沿依赖链"传染"**。

一个 `DEFAULT` 单例，如果它依赖一个 `REQUEST` 作用域的 provider，那么它自己也必须变成 `REQUEST` 作用域。原因：单例里存着一个"每请求变"的依赖，语义上矛盾——单例只创建一次，它依赖的 `REQUEST` provider 却要每请求换，不可能。

Nest 会自动把这个依赖链上的作用域**向上对齐**。所以：

```typescript
@Injectable({ scope: Scope.REQUEST })   // 请求作用域
export class TenantService {}

@Injectable()                            // 没标，但依赖了 TenantService
export class OrderService {
  constructor(private readonly tenant: TenantService) {}
  // OrderService 会被自动升级为 REQUEST 作用域！
}
```

#### 3. REQUEST 作用域背后的机制：AsyncLocalStorage

`REQUEST` 作用域靠 Node 的 **AsyncLocalStorage**（异步上下文跟踪）实现。每个请求进来，Nest 给它挂一个独立的"注入上下文"，请求处理链上的所有异步操作都能拿到这个上下文——所以"同一请求内注入同一个实例，不同请求隔离"。

**注意**：`REQUEST` 只在 HTTP 上下文有意义。定时任务、队列消费者没有 HTTP 请求，注入 `@Inject(REQUEST)` 会报错（见踩坑）。

#### 4. 生命周期钩子：五个 + 执行顺序

```typescript
@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() { await this.prisma.$connect(); }
  async onModuleDestroy() { await this.prisma.$disconnect(); }
}
```

| 钩子 | 触发时机 | 典型用途 |
|------|---------|---------|
| `OnModuleInit` | 本模块 provider 实例化完成后 | 建连接、初始化资源 |
| `OnApplicationBootstrap` | 所有模块初始化完成后 | 依赖其他模块就绪后的预热 |
| `OnModuleDestroy` | 模块销毁前 | 释放连接、清理资源 |
| `BeforeApplicationShutdown` | 收到关闭信号后、退出前 | 停止接收新请求 |
| `OnApplicationShutdown` | 最后一步，即将退出 | 最终清理 |

执行顺序是**自底向上**：依赖先初始化，被依赖者后初始化；关闭时**反过来**（先销毁被依赖者，再销毁依赖者）。

#### 5. 优雅关闭的完整机制

默认 Node 收到 SIGTERM（Docker stop / K8s 滚动更新）会直接退出，钩子来不及跑。启用优雅关闭：

```typescript
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
await app.listen(3000);
```

`enableShutdownHooks()` 监听了 `SIGTERM` / `SIGINT` 等信号，收到后：

1. 停止接收新请求（让负载均衡摘除）
2. 跑 `BeforeApplicationShutdown` → `OnApplicationShutdown`
3. 释放数据库连接、队列连接
4. 退出进程

配合 K8s 的 `terminationGracePeriodSeconds`（默认 30 秒），给应用一个 drain 窗口。**窗口够不够处理在途请求，要按业务最长请求时长来设。**

### 行业最佳实践怎么用

- **默认全用 `DEFAULT`，只有"请求上下文"才用 `REQUEST`**。滥用 `REQUEST` 会让每个请求都重建依赖链，性能下降——但作用域传染可能让你"无意中"把整条链都变成 REQUEST，要警惕。
- **连接类资源挂生命周期钩子**：数据库连接池、Redis 客户端，`OnModuleInit` 建、`OnModuleDestroy` 释放——官方包全是这个模式。
- **容器部署必开优雅关闭 + 合理 grace period**：否则滚动更新硬杀请求。

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **`REQUEST` vs `TRANSIENT`** | REQUEST 是"每请求一份"（同请求内共享）；TRANSIENT 是"每次注入一份"（同请求内注入两次都是两个实例）。 |
| **`OnModuleInit` vs `OnApplicationBootstrap`** | 前者"本模块好了"；后者"全应用好了"。依赖其他模块就绪时用后者。 |
| **作用域传染 vs 显式声明** | 你只给 TenantService 标了 REQUEST，但依赖链上的 provider 会被自动升级，不用每个都标。 |

## 灵魂拷问

**Q1：为什么 `REQUEST` 作用域能隔离租户，`DEFAULT` 不能？**

因为 DEFAULT 是全局单例，所有请求共享同一份，任何请求都能读到别人写入的状态。REQUEST 每请求一份，天然隔离。**单例里存"可变请求状态"是并发 bug 的温床。**

**Q2：为什么作用域要"传染"，不能只传染到直接依赖？**

因为传染的语义是"一个单例不能持有每请求变的依赖"。如果 OrderService（单例）依赖 TenantService（每请求），OrderService 里的 tenant 字段到底是哪个请求的？矛盾。所以必须整条链升级。**这是作用域设计的一致性原则。**

**Q3：优雅关闭的窗口够不够处理在途请求？**

默认不够。K8s 默认 30 秒，如果你的在途请求要 60 秒，需要调大 `terminationGracePeriodSeconds`，并用 `readinessProbe` 在关闭期间把 pod 摘出负载均衡，让新请求不再进来。

**Q4：为什么连接类 provider 要实现 `OnModuleDestroy`？**

不释放连接，进程退出时连接池里的 TCP 连接残留到对端超时；测试里反复启停会泄漏文件句柄。**优雅释放是"能反复起停"的前提。**

## 最佳实践

**DO ✅**

- 请求级上下文（租户/用户/requestId）用 REQUEST 作用域 + 中间件写入。
- 数据库、缓存、队列连接在 OnModuleInit 建、OnModuleDestroy 释放。
- 生产 enableShutdownHooks() + 容器 grace period 配合。

**DON'T ❌**

- 不要在单例 provider 里存请求相关可变状态。
- 不要滥用 REQUEST/TRANSIENT（有创建成本，且会传染整条链）。
- 不要在 OnModuleInit 里做依赖还没就绪的事。

## 代码实战

多租户隔离的完整实现：

```typescript
// tenant.middleware.ts —— 写入租户 ID
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req, res, next) {
    (req as any).tenantId = req.headers['x-tenant-id'];
    next();
  }
}
```

```typescript
// tenant.service.ts —— REQUEST 作用域，每请求一份
@Injectable({ scope: Scope.REQUEST })
export class TenantService {
  constructor(@Inject(REQUEST) private readonly req: Request) {}
  get tenantId() { return this.req.headers['x-tenant-id']; }
}
```

```typescript
// prisma.service.ts —— 单例 + 生命周期钩子管理连接
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }
}
```

```typescript
// main.ts —— 优雅关闭
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
await app.listen(3000);
```

## 实操练习

1. 建一个 REQUEST 作用域的 `RequestContextService`，用中间件写入 `x-request-id`，日志里打印，确认每个请求 ID 不同。
2. 给一个 service 实现 OnModuleInit/OnModuleDestroy，观察执行顺序。
3. 开 enableShutdownHooks，Ctrl+C 观察清理日志。

**验收标准：**

- [ ] 并发两个请求，各自 requestId 不同、互不串号
- [ ] 把 RequestContextService 改成 DEFAULT 作用域，能复现串号，再改回
- [ ] Ctrl+C 停止时能看到 OnModuleDestroy 日志（优雅关闭生效）
- [ ] 能说清"作用域传染"：一个单例依赖 REQUEST provider 会发生什么

## 踩坑与排障

**坑 1：REQUEST 作用域在非 HTTP 上下文拿不到 REQUEST**

- **症状**：定时任务/队列消费者里注入了 `@Inject(REQUEST)`，抛 `Nest can't resolve dependencies` 或拿到 undefined。
- **根因**：REQUEST 只有 HTTP 请求上下文才有，定时任务、BullMQ 消费者没有 HTTP 请求。
- **修复**：任务里显式传入需要的上下文参数，别依赖 REQUEST。

**坑 2：单例串号（租户数据错乱）**

- **症状**：并发请求下，用户 A 看到了用户 B 的租户数据。
- **根因**：把请求级状态（tenantId）存进了 DEFAULT 单例。
- **修复**：请求级状态用 REQUEST 作用域，或中间件 + AsyncLocalStorage 显式隔离。

**坑 3：升级时在途请求被硬杀**

- **症状**：滚动发布时，部分请求报 502/连接重置。
- **根因**：没开 enableShutdownHooks，或 grace period 太短。
- **修复**：开优雅关闭 + 合理 grace period + readiness 探针摘流量。

## 本章小结

- 三种作用域：DEFAULT 单例 / REQUEST 每请求 / TRANSIENT 每次注入，且会沿依赖链传染。
- 生命周期钩子五连，执行自底向上，关闭反向。
- 生产必做：请求上下文 REQUEST 隔离 + 优雅关闭。

**它在请求链上的位置**：作用域决定"每来一个请求，链上的对象要不要重建"；生命周期钩子在链的两端——启动建好、关闭拆掉。
