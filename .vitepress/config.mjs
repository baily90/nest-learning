import { defineConfig } from 'vitepress'

// GitHub Pages 部署在 https://<user>.github.io/nest-learning/ 子路径下
const base = '/nest-learning/'

export default defineConfig({
  lang: 'zh-CN',
  title: 'NestJS 全栈与微服务学习指南',
  description: '从框架核心机制到生产级微服务架构的 NestJS 系统学习路径',
  base,
  cleanUrls: true,
  lastUpdated: true,
  srcExclude: ['README.md', 'labs/**'],

  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: 'GitHub', link: 'https://github.com/baily90/nest-learning' }
    ],

    sidebar: [
      {
        text: '00 · 环境准备',
        collapsed: false,
        items: [
          { text: '环境准备', link: '/00-环境准备/01-环境准备' }
        ]
      },
      {
        text: '01 · 核心机制',
        collapsed: false,
        items: [
          { text: '模块系统与依赖注入', link: '/01-核心机制/01-模块系统与依赖注入' },
          { text: 'Controller 与路由', link: '/01-核心机制/02-Controller与路由' },
          { text: 'Provider 作用域与生命周期', link: '/01-核心机制/03-Provider作用域与生命周期' },
          { text: '动态模块与模块引用', link: '/01-核心机制/04-动态模块与模块引用' },
          { text: '请求生命周期全景', link: '/01-核心机制/05-请求生命周期全景' },
          { text: '中间件', link: '/01-核心机制/06-中间件' },
          { text: '异常过滤器', link: '/01-核心机制/07-异常过滤器' },
          { text: '管道', link: '/01-核心机制/08-管道' },
          { text: '守卫', link: '/01-核心机制/09-守卫' },
          { text: '拦截器', link: '/01-核心机制/10-拦截器' },
          { text: '执行上下文与自定义装饰器', link: '/01-核心机制/11-执行上下文与自定义装饰器' },
          { text: '平台无关性', link: '/01-核心机制/12-平台无关性' },
          { text: '测试', link: '/01-核心机制/13-测试' }
        ]
      },
      {
        text: '02 · 数据层',
        collapsed: false,
        items: [
          { text: '数据库与 ORM 选型', link: '/02-数据层/01-数据库与ORM选型' },
          { text: 'Prisma 深入', link: '/02-数据层/02-Prisma深入' },
          { text: 'Redis 深入', link: '/02-数据层/03-Redis深入' },
          { text: '缓存', link: '/02-数据层/04-缓存' }
        ]
      },
      {
        text: '03 · 业务通用能力',
        collapsed: false,
        items: [
          { text: '配置管理', link: '/03-业务通用能力/01-配置管理' },
          { text: '校验与序列化', link: '/03-业务通用能力/02-校验与序列化' },
          { text: '认证', link: '/03-业务通用能力/03-认证' },
          { text: '授权与 RBAC', link: '/03-业务通用能力/04-授权与RBAC' },
          { text: '消息队列基础', link: '/03-业务通用能力/05-消息队列基础' },
          { text: '队列与异步任务', link: '/03-业务通用能力/06-队列与异步任务' },
          { text: '任务调度与进程内事件', link: '/03-业务通用能力/07-任务调度与进程内事件' },
          { text: '文件上传、存储与邮件', link: '/03-业务通用能力/08-文件上传存储与邮件' },
          { text: 'HTTP 客户端', link: '/03-业务通用能力/09-HTTP客户端' }
        ]
      },
      {
        text: '04 · 安全加固',
        collapsed: false,
        items: [
          { text: '加密与哈希', link: '/04-安全加固/01-加密与哈希' },
          { text: '安全头与 CORS', link: '/04-安全加固/02-安全头与CORS' },
          { text: 'CSRF 与限流', link: '/04-安全加固/03-CSRF与限流' },
          { text: 'Cookie、Session 与状态管理', link: '/04-安全加固/04-CookieSession与状态管理' }
        ]
      },
      {
        text: '05 · 工程化',
        collapsed: false,
        items: [
          { text: '日志', link: '/05-工程化/01-日志' },
          { text: 'OpenAPI 契约', link: '/05-工程化/02-OpenAPI契约' },
          { text: 'API 版本控制', link: '/05-工程化/03-API版本控制' },
          { text: '部署与容器化', link: '/05-工程化/04-部署与容器化' }
        ]
      },
      {
        text: '06 · 可靠性与可观测',
        collapsed: false,
        items: [
          { text: '弹性：重试、超时、熔断', link: '/06-可靠性与可观测/01-弹性重试超时熔断' },
          { text: '幂等与事务性 Outbox', link: '/06-可靠性与可观测/02-幂等与事务性Outbox' },
          { text: '工作流', link: '/06-可靠性与可观测/03-工作流' },
          { text: '分布式锁与健康检查', link: '/06-可靠性与可观测/04-分布式锁与健康检查' },
          { text: '可观测性与分布式追踪', link: '/06-可靠性与可观测/05-可观测性与分布式追踪' }
        ]
      },
      {
        text: '07 · 微服务',
        collapsed: false,
        items: [
          { text: '微服务基础与 Transport 抽象', link: '/07-微服务/01-微服务基础与Transport抽象' },
          { text: 'Transport 选型', link: '/07-微服务/02-Transport选型' },
          { text: '消息模式与序列化', link: '/07-微服务/03-消息模式与序列化' },
          { text: '分布式事务与最终一致性', link: '/07-微服务/04-分布式事务与最终一致性' },
          { text: '微服务部署与编排', link: '/07-微服务/05-微服务部署与编排' }
        ]
      },
      {
        text: '08 · 选修',
        collapsed: true,
        items: [
          { text: 'WebSockets 实时通信', link: '/08-选修/01-WebSockets' },
          { text: 'SSE 服务端推送', link: '/08-选修/02-SSE服务端推送' },
          { text: 'GraphQL', link: '/08-选修/03-GraphQL' },
          { text: 'MCP Server', link: '/08-选修/04-MCP-Server' },
          { text: 'AI 应用', link: '/08-选修/05-AI应用' }
        ]
      },
      {
        text: '附录',
        collapsed: false,
        items: [
          { text: 'A · 术语表', link: '/附录/A-术语表' },
          { text: 'B · 框架对比', link: '/附录/B-框架对比' },
          { text: 'C · ORM 对比', link: '/附录/C-ORM对比' },
          { text: 'D · 一三方包清单', link: '/附录/D-一三方包清单' },
          { text: 'E · 官方教程索引', link: '/附录/E-官方教程索引' },
          { text: 'F · 实用 Recipes 速查', link: '/附录/F-实用Recipes速查' },
          { text: 'G · 迁移指南', link: '/附录/G-迁移指南' }
        ]
      }
    ],

    outline: {
      label: '本页目录',
      level: [2, 3]
    },

    docFooter: {
      prev: '上一章',
      next: '下一章'
    },

    lastUpdated: {
      text: '最后更新'
    },

    search: {
      provider: 'local'
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/baily90/nest-learning' }
    ]
  }
})
