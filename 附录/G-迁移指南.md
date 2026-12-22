# 附录 G：迁移指南

> 从其他框架/语言迁移到 NestJS 的对照。前端转后端的你，最有用的是 Express 和 Fastify 迁移。

## 从 Express 迁移

Express 是"极简路由库"，Nest 是"完整框架"。迁移核心是**引入架构**：

| Express 概念 | Nest 对应 |
|--------------|-----------|
| 路由 | @Controller + @Get/@Post 装饰器 |
| 中间件 | Nest 中间件（第 6 章） |
| req/res | @Req/@Res（但尽量用装饰器，第 2 章） |
| 无 DI | 模块 + Provider + DI（第 1 章） |
| 错误处理 | 异常过滤器（第 7 章） |

**迁移建议**：不用一次性重写。Nest 底层就是 Express，可以逐步把 Express 的路由搬进 Controller。

## 从 Fastify 迁移

Fastify 和 Nest 都偏"结构清晰"，迁移更平滑：

| Fastify 概念 | Nest 对应 |
|--------------|-----------|
| 插件 | 模块 |
| 装饰器 | @Controller + Provider |
| fastify-plugin | DynamicModule（第 4 章） |

## 从 Spring Boot 迁移

Nest 的设计深受 Angular/Spring 影响，Spring 开发者会觉得亲切：

| Spring 概念 | Nest 对应 |
|-------------|-----------|
| @Component/@Service | @Injectable + Provider |
| @Autowired | 构造函数注入 |
| @RestController | @Controller |
| @Bean | Provider（useFactory） |
| @Configuration | DynamicModule |

## 从其他语言

官方还提供了 Django、FastAPI、Laravel、ASP.NET Core 的迁移指南，见 docs.nestjs.com/migrating。
