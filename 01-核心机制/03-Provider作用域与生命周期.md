# 第3章：Provider 作用域与生命周期

## 引言

电商做多租户改造后，出过一个"串号"事故：请求 A 把租户 ID 写进一个共享的 `TenantService`，还没处理完，请求 B 又写了进去，结果用户看到了别人租户的数据。这是**作用域没搞对**。

另一个事故：应用重启发布时直接 kill 进程，几十个正在处理的订单请求瞬间中断，订单写一半丢了。这是**没做优雅关闭**。

这两个问题，一个关于"实例活多久"，一个关于"实例在启动/关闭时该做什么"。这一章讲透。

---

## 全景图：两个维度

这一章讲的两个概念，回答两个不同的问题：

| 概念 | 回答的问题 |
|------|-----------|
| **作用域（Scope）** | 一个 provider 的实例活多久？被多少人共享？ |
| **生命周期（Lifecycle）** | 实例在应用启动/关闭的哪个时间点，该做哪些事？ |

第 1 章说过，默认单例是"每个模块一份"。但有些东西天生不能共享——租户 ID、请求 ID 这种"跟着请求走"的上下文，必须每个请求一份。作用域就是给这些"例外"开的门。

---

## 第一块：三种作用域

### 一句话直觉解释

作用域决定"一个实例活多久"：是活到应用结束（单例）、活到一个请求结束（每请求一份）、还是每次注入都换新的（每次一份）。

### 三种作用域

```typescript
import { Injectable, Scope } from '@nestjs/common';

// 默认：每个模块一份（单例）
@Injectable()
export class ProductService {}

// 每个 HTTP 请求一份
@Injectable({ scope: Scope.REQUEST })
export class TenantService {}

// 每次注入一份
@Injectable({ scope: Scope.TRANSIENT })
export class LoggerService {}
```

| 作用域 | 实例数 | 何时创建 | 典型用途 |
|--------|--------|---------|---------|
| `DEFAULT` | 每模块一份 | 首次被依赖时创建一次 | 绝大多数 provider |
| `REQUEST` | 每个请求一份 | 每个请求进来时创建 | 请求级上下文（租户/用户/requestId） |
| `TRANSIENT` | 每次注入一份 | 每次被注入时创建 | 每次都要全新状态的场景 |

> **我的见解**：绝大多数时候你根本不需要碰作用域——默认单例就对了。`REQUEST` 和 `TRANSIENT` 是给"请求级状态"和"每次都要全新状态"这两个特定场景留的口子。**滥用 `REQUEST` 会让每个请求都重建整条依赖链，性能下降**，这个代价下面讲"作用域传染"时你会看得更清楚。

---

## 第二块：作用域传染

### 一句话直觉解释

作用域会"传染"：一个单例如果依赖了一个每请求一份的 provider，那它自己也必须变成每请求一份——因为单例里存着一个"每请求变"的东西，语义上矛盾。

### 机制

Nest 会自动把依赖链上的作用域**向上对齐**：

```typescript
@Injectable({ scope: Scope.REQUEST })   // 请求作用域
export class TenantService {}

@Injectable()                            // 没标，但依赖了 TenantService
export class OrderService {
  constructor(private readonly tenant: TenantService) {}
  // OrderService 会被自动升级为 REQUEST 作用域！
}
```

为什么必须传染？因为 `OrderService` 是单例的话，它里面的 `tenant` 字段到底是哪个请求的？没法回答。**一个单例不能持有"每请求变"的依赖**，所以整条链都得升级。

> **场景类比**：这就像一辆"共享单车"（单例）上装了一个"专属座位"（每请求）。专属座位是谁的？说不清。要么把整辆车都变成专属（传染），要么别装专属座位。

> **我的见解**：作用域传染是最容易被忽略的机制，也是 `REQUEST` 的隐性成本来源。你以为只给 `TenantService` 标了 `REQUEST`，实际上**整条依赖它的链都变成了 `REQUEST`**——每个请求都重建一长串对象，性能悄悄下降。所以 `REQUEST` 要克制，只给真正需要"请求级隔离"的那一个 provider 标。

---

## 第三块：生命周期钩子

### 一句话直觉解释

生命周期钩子让你在"应用启动完成"和"应用关闭前"这两个时间点，执行自己的逻辑——比如启动时连数据库、关闭时断连接。

### 五个钩子

```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    // 本模块初始化完成后：连数据库
    await this.connect();
  }
  async onModuleDestroy() {
    // 关闭前：断连接
    await this.disconnect();
  }

  private async connect() {}
  private async disconnect() {}
}
```

| 钩子 | 触发时机 | 典型用途 |
|------|---------|---------|
| `OnModuleInit` | 本模块 provider 实例化完成后 | 建连接、初始化资源 |
| `OnApplicationBootstrap` | 所有模块初始化完成后 | 依赖其他模块就绪后的预热 |
| `OnModuleDestroy` | 模块销毁前 | 释放连接、清理资源 |
| `BeforeApplicationShutdown` | 收到关闭信号后、退出前 | 停止接收新请求 |
| `OnApplicationShutdown` | 最后一步，即将退出 | 最终清理 |

执行顺序是**自底向上**：依赖先初始化，被依赖者后初始化；关闭时**反过来**。

> **我的见解**：五个钩子里，你 90% 的时间只会用两个——`OnModuleInit`（启动连资源）和 `OnModuleDestroy`（关闭断资源）。**连接类 provider（数据库、Redis、队列）实现这两个钩子，是官方包的统一范式**，第 8 章接 Prisma 时你会看到一模一样的写法。另外两个 `OnApplicationBootstrap` 和 `BeforeApplicationShutdown` 用得少，知道它们"比模块级更晚/更早"就行。

---

## 第四块：优雅关闭

### 一句话直觉解释

默认 Node 收到 SIGTERM（Docker stop、K8s 滚动更新）会直接退出，生命周期钩子来不及跑。优雅关闭就是让它"先跑完清理，再退出"。

### 机制

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();   // 关键：开启优雅关闭
  await app.listen(3000);
}
bootstrap();
```

`enableShutdownHooks()` 监听了 `SIGTERM` / `SIGINT` 等信号，收到后：

1. 停止接收新请求（让负载均衡摘除）
2. 跑 `BeforeApplicationShutdown` → `OnApplicationShutdown`
3. 释放数据库连接、队列连接
4. 退出进程

配合 K8s 的 `terminationGracePeriodSeconds`（默认 30 秒），给应用一个 drain 窗口。**这个窗口够不够处理在途请求，要按业务最长请求时长来设。**

> **我的见解**：优雅关闭是"容器部署"的必做项，不是可选项。没开它，滚动更新时会硬杀在途请求——用户看到的就是"下单下到一半报 502"。**启用优雅关闭 + 合理 grace period + readiness 探针摘流量**，三件套缺一不可，这是第 20 章部署时会再次强调的。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **`REQUEST` vs `TRANSIENT`** | REQUEST 是"每请求一份"（同请求内共享）；TRANSIENT 是"每次注入一份"（同请求内注入两次也是两个实例）。 |
| **`OnModuleInit` vs `OnApplicationBootstrap`** | 前者"本模块好了"；后者"全应用好了"。依赖其他模块就绪时用后者。 |
| **作用域传染 vs 显式声明** | 你只给 TenantService 标了 REQUEST，但依赖链上的 provider 会被自动升级，不用每个都标。 |
| **优雅关闭 vs 硬杀** | 优雅关闭先跑清理钩子再退出；硬杀直接 kill，在途请求丢失。 |

---

## 灵魂拷问

**Q1：为什么 `REQUEST` 作用域能隔离租户，`DEFAULT` 不能？**

因为 DEFAULT 是单例，所有请求共享同一份，任何请求都能读到别人写入的状态。REQUEST 每请求一份，天然隔离。**单例里存"可变请求状态"是并发 bug 的温床。**

**Q2：为什么作用域要"传染"，不能只传染到直接依赖？**

因为传染的语义是"一个单例不能持有每请求变的依赖"。如果 OrderService（单例）依赖 TenantService（每请求），OrderService 里的 tenant 字段到底是哪个请求的？矛盾。所以必须整条链升级。**这是作用域设计的一致性原则。**

**Q3：优雅关闭的窗口够不够处理在途请求？**

默认不够。K8s 默认 30 秒，如果你的在途请求要 60 秒，需要调大 `terminationGracePeriodSeconds`，并用 `readinessProbe` 在关闭期间把 pod 摘出负载均衡，让新请求不再进来。

**Q4：为什么连接类 provider 要实现 `OnModuleDestroy`？**

不释放连接，进程退出时连接池里的 TCP 连接残留到对端超时；测试里反复启停会泄漏文件句柄。**优雅释放是"能反复起停"的前提。**

---

## 最佳实践

**DO ✅**

- 请求级上下文（租户/用户/requestId）用 REQUEST 作用域 + 中间件写入。
- 数据库、缓存、队列连接在 OnModuleInit 建、OnModuleDestroy 释放。
- 生产 enableShutdownHooks() + 容器 grace period 配合。

**DON'T ❌**

- 不要在单例 provider 里存请求相关可变状态。
- 不要滥用 REQUEST/TRANSIENT（有创建成本，且会传染整条链）。
- 不要在 OnModuleInit 里做依赖还没就绪的事。

---

## 代码实战

多租户隔离 + 优雅关闭的完整实现：

```typescript
// tenant.middleware.ts —— 写入租户 ID
import { Injectable, NestMiddleware } from '@nestjs/common';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: any, res: any, next: () => void) {
    req.tenantId = req.headers['x-tenant-id'];
    next();
  }
}
```

```typescript
// tenant.service.ts —— REQUEST 作用域，每请求一份
import { Injectable, Scope, Inject } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';

@Injectable({ scope: Scope.REQUEST })
export class TenantService {
  constructor(@Inject(REQUEST) private readonly req: any) {}

  get tenantId() {
    return this.req.headers['x-tenant-id'];
  }
}
```

```typescript
// prisma.service.ts —— 单例 + 生命周期钩子管理连接
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

```typescript
// main.ts —— 优雅关闭
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await app.listen(3000);
}
bootstrap();
```

---

## 实操练习

1. 建一个 REQUEST 作用域的 `RequestContextService`，用中间件写入 `x-request-id`，日志里打印，确认每个请求 ID 不同。
2. 给一个 service 实现 OnModuleInit/OnModuleDestroy，观察执行顺序。
3. 开 enableShutdownHooks，Ctrl+C 观察清理日志。

**验收标准：**

- [ ] 并发两个请求，各自 requestId 不同、互不串号
- [ ] 把 RequestContextService 改成 DEFAULT 作用域，能复现串号，再改回
- [ ] Ctrl+C 停止时能看到 OnModuleDestroy 日志（优雅关闭生效）
- [ ] 能说清"作用域传染"：一个单例依赖 REQUEST provider 会发生什么

---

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

---

## 本章小结

- 三种作用域：DEFAULT 单例 / REQUEST 每请求 / TRANSIENT 每次注入，且会沿依赖链传染。
- 生命周期钩子五连，执行自底向上，关闭反向。
- 生产必做：请求上下文 REQUEST 隔离 + 优雅关闭。

**它在请求链上的位置**：作用域决定"每来一个请求，链上的对象要不要重建"；生命周期钩子在链的两端——启动建好、关闭拆掉。
