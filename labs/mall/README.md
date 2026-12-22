# mall —— 电商系统主线项目

nest-learning 教程的贯穿项目，从第 1 章开始逐步长成完整电商系统（单体 → 微服务）。

## 里程碑（git tag）

每个 tag 对应"那一章结束时"的完整代码状态：

| tag | 对应章节 | 内容 |
|-----|---------|------|
| ch01 | 模块系统与依赖注入 | ProductModule 骨架（DI + useFactory） |
| ch02 | Controller 与路由 | 商品 CRUD |
| ch03 | Provider 作用域与生命周期 | 多租户隔离 + 优雅关闭 |
| ch04 | 动态模块与模块引用 | PaymentModule 动态模块 |
| ch05 | 请求生命周期全景 | （概念章，无代码变化） |
| ch06 | 中间件 | traceId + 耗时日志 |
| ch07 | 异常过滤器 | 全局统一错误格式 |
| ch08 | 管道 | ParseIntPipe + 自定义管道 |
| ch09 | 守卫 | AuthGuard |
| ch10 | 拦截器 | 响应包装 + 耗时日志 |
| ch11 | 执行上下文与自定义装饰器 | @Roles + @CurrentUser |
| ch12 | 平台无关性 | 切换 Fastify |
| ch13 | 测试 | 单元测试 + e2e |
| ch14 | 数据库与 ORM 选型 | Prisma 初始化 |
| ch15 | Prisma 深入 | 关系建模 + 事务 |
| ch16 | Redis 深入 | RedisService |
| ch17 | 缓存 | Cache Aside |
| ch18 | 配置管理 | @nestjs/config + zod |
| ch19 | 校验与序列化 | DTO + ValidationPipe |
| ch20 | 认证 | JWT 双 token + refresh 轮换 |
| ch21 | 授权与 RBAC | OwnershipGuard |
| ch22 | 消息队列基础 | （概念章） |
| ch23 | 队列与异步任务 | BullMQ |
| ch24 | 任务调度与进程内事件 | cron + event-emitter |
| ch25 | 文件存储、邮件 | StorageService + MailService |
| ch26 | HTTP 客户端 | axios 封装 |
| ch27 | 加密与哈希 | crypto 工具 |
| ch28 | 安全头与 CORS | helmet + CORS |
| ch29 | CSRF 与限流 | throttler |
| ch30 | Cookie、Session | 概念说明 |
| ch31 | 日志 | JSON logger |
| ch32 | OpenAPI | Swagger |
| ch33 | API 版本控制 | URI 版本 |
| ch34 | 部署与容器化 | Dockerfile + healthcheck |
| ch35 | 弹性 | 重试/超时/熔断 |
| ch36 | 幂等与 Outbox | 幂等键 + outbox 接力 |
| ch37 | 工作流 | 订单状态机 |
| ch38 | 分布式锁与健康检查 | Redis 锁 + health |
| ch39 | 可观测性 | 手动埋点 tracer |
| ch40~44 | 微服务 | 见 labs/microservices |
| ch45~49 | 选修 | WebSocket/SSE + GraphQL/MCP/AI 骨架 |

## 从某一章开始

```bash
git clone <repo>
cd nest-learning/labs/mall
git checkout ch01      # 拿到第 1 章结束时的代码
npm install
npm run start:dev
```

## 快速启动

```bash
# 1. 起数据库和 Redis
docker compose up -d

# 2. 装依赖 + 生成 Prisma 客户端
npm install
npx prisma generate

# 3. 启动
npm run start:dev
```

浏览器打开 http://localhost:3000/products 查看商品列表。
