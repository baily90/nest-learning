# 附录 B：框架对比

## NestJS vs Express vs Fastify vs Hono

NestJS 本身不是一个 HTTP 服务器，它构建在 Express / Fastify / node:http 之上。所以"对比"分两层：**框架层（Nest vs 直接用 Express 等）** 和 **引擎层（Express vs Fastify vs node:http）**。

### 框架层

| 维度 | NestJS | Express | Fastify | Hono |
|------|--------|---------|---------|------|
| 定位 | 完整框架（架构 + DI + 模块） | 极简路由库 | 高性能框架 | 边缘轻量框架 |
| 架构 | 强（模块/DI/装饰器） | 无（自由发挥） | 中（插件） | 轻 |
| 学习曲线 | 陡 | 平 | 中 | 平 |
| 适合 | 大型业务系统、微服务 | 小工具、教学 | 高性能 API | 边缘/Serverless |
| TypeScript | 一等公民 | 需自己配 | 好 | 好 |

**结论**：NestJS 的价值在**架构**——它逼着你用模块化、DI、分层，大型项目和多人协作时这些约束是资产。Express 自由但自由到后期变成"一锅粥"。**小项目用 Express/Hono 轻快，业务系统用 Nest 规范。**

### 引擎层（Nest 底下用谁）

官方基准（Nest v12）：Nest on node:http 比 Express 高约 50% 吞吐，比裸 Fastify 低约 3%。

| 引擎 | 生态 | 性能 | 选择 |
|------|------|------|------|
| Express | 最成熟 | 基准 | 默认 |
| Fastify | 较成熟 | 高 | 性能敏感 |
| node:http | 零依赖 | 高 | 极致轻量 |

**结论**：默认 Express，性能瓶颈出现再换 Fastify。详见第 7 章。
