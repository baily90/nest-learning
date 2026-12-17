---
layout: home

hero:
  name: "NestJS 全栈与微服务"
  text: "从核心机制到生产级架构的系统学习"
  tagline: 不讲黑话，不用类比，全用真实业务场景讲透每一个机制。
  actions:
    - theme: brand
      text: 从环境准备开始
      link: /00-环境准备/01-环境准备
    - theme: alt
      text: 先看怎么学
      link: "#为什么这么学"

features:
  - title: 一条主线，电商系统贯穿
    details: 从空项目起步，逐章长成「单体电商系统」，最后拆成 user / product / order / payment / notification 五个微服务。每个机制都落在真实业务里。
  - title: 基于 NestJS v12 最新官方文档
    details: 对照 docs.nestjs.com 的官方结构与一三方包（authentication / authorization / resilience / outbox / idempotency / workflows / locks），不做过时教程的复读机。
  - title: 机制级深度，不碰前端类比
    details: 每个概念讲清「它解决什么问题 → 在请求链的哪个位置 → 底层怎么运转」，关键处点到源码文件，不靠类比糊弄过去。
  - title: 生产事故开场，排障导向
    details: 每章从真实线上事故/痛点切入，灵魂拷问是「并发下这行代码会怎样」而不是「背八股」。教你排障，不教你复述。
  - title: 每章可运行代码 + 可验收练习
    details: 代码能 `npm test` / `curl` 验证，实操练习有明确验收标准，跑通才算过。
  - title: 直指生产级微服务
    details: 重试熔断、幂等、事务性 Outbox、分布式锁、长流程工作流、分布式追踪——官方可靠性全家桶一条龙讲透。
---

## 为什么这么学

市面上大多数 NestJS 教程有两个毛病：

1. **过时**。NestJS 已经到 v12，官方文档 2026 年底大改版，新增了 reliability、security、observability 等章节和一大批官方一三方包，老教程还在讲 v10/v11 的手写 `passport-jwt` 那套。
2. **要么太浅，要么堆概念**。入门教程只教你「Controller 加个装饰器」，进阶文章又一堆名词砸过来，中间缺了「机制为什么这么设计、出问题怎么排」这一层。

这份资料补的就是中间这层：

- **机制级**：DI 容器怎么实例化 provider、请求生命周期每一步谁先谁后、动态模块为什么 `forRootAsync` 长这样——讲清「为什么」，而不是「是什么」。
- **用真实场景**：不拿前端概念类比（你已经是前端，不需要），直接用「订单系统下单时库存扣了但订单没写进去怎么办」这种场景引出知识点。
- **排障导向**：每章的「灵魂拷问」和「踩坑排障」都对准「线上出问题时你该怎么办」。

下一章，从搭环境开始 → [环境准备](/00-环境准备/01-环境准备)
