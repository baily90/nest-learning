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
  srcExclude: ['README.md', 'labs/**', '**/_TEMPLATE.md'],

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
          { text: 'Provider 作用域与生命周期', link: '/01-核心机制/02-Provider作用域与生命周期' },
          { text: '动态模块与模块引用', link: '/01-核心机制/03-动态模块与模块引用' },
          { text: '请求生命周期全链路', link: '/01-核心机制/04-请求生命周期全链路' },
          { text: '执行上下文与反射', link: '/01-核心机制/05-执行上下文与反射' },
          { text: '测试', link: '/01-核心机制/06-测试' },
          { text: '平台无关性与 HTTP 适配器', link: '/01-核心机制/07-平台无关性与HTTP适配器' }
        ]
      },
      {
        text: '02 · 数据层',
        collapsed: false,
        items: [
          { text: '数据库与 ORM 选型', link: '/02-数据层/01-数据库与ORM选型' },
          { text: 'Prisma 深入', link: '/02-数据层/02-Prisma深入' },
          { text: '缓存', link: '/02-数据层/03-缓存' }
        ]
      },
      {
        text: '03 · 业务通用能力',
        collapsed: false,
        items: [
          { text: '认证', link: '/03-业务通用能力/01-认证' },
          { text: '授权与 RBAC', link: '/03-业务通用能力/02-授权与RBAC' },
          { text: '队列与异步任务', link: '/03-业务通用能力/03-队列与异步任务' },
          { text: '任务调度与进程内事件', link: '/03-业务通用能力/04-任务调度与进程内事件' },
          { text: '文件存储、邮件与 HTTP 客户端', link: '/03-业务通用能力/05-文件存储邮件与HTTP客户端' }
        ]
      },
      {
        text: '04 · 工程化',
        collapsed: false,
        items: [
          { text: '配置、校验与序列化', link: '/04-工程化/01-配置校验与序列化' },
          { text: '日志', link: '/04-工程化/02-日志' },
          { text: 'OpenAPI 契约', link: '/04-工程化/03-OpenAPI契约' },
          { text: '安全加固', link: '/04-工程化/04-安全加固' },
          { text: '部署与容器化', link: '/04-工程化/05-部署与容器化' }
        ]
      },
      {
        text: '05 · 可靠性与可观测',
        collapsed: false,
        items: [
          { text: '弹性：重试、超时、熔断', link: '/05-可靠性可观测/01-弹性重试超时熔断' },
          { text: '幂等与事务性 Outbox', link: '/05-可靠性可观测/02-幂等与事务性Outbox' },
          { text: '工作流、分布式锁与健康检查', link: '/05-可靠性可观测/03-工作流分布式锁与健康检查' },
          { text: '可观测性与分布式追踪', link: '/05-可靠性可观测/04-可观测性与分布式追踪' }
        ]
      },
      {
        text: '06 · 微服务架构',
        collapsed: false,
        items: [
          { text: '微服务基础与 Transport 抽象', link: '/06-微服务架构/01-微服务基础与Transport抽象' },
          { text: 'Transport 选型', link: '/06-微服务架构/02-Transport选型' },
          { text: '消息模式与序列化', link: '/06-微服务架构/03-消息模式与序列化' },
          { text: '分布式事务与最终一致性', link: '/06-微服务架构/04-分布式事务与最终一致性' },
          { text: '微服务部署与编排', link: '/06-微服务架构/05-微服务部署与编排' }
        ]
      },
      {
        text: '07 · 选修',
        collapsed: true,
        items: [
          { text: 'WebSockets 实时通信', link: '/07-选修/01-WebSockets实时通信' },
          { text: 'GraphQL', link: '/07-选修/02-GraphQL' },
          { text: 'MCP Server', link: '/07-选修/03-MCP-Server' },
          { text: 'AI 应用', link: '/07-选修/04-AI应用' }
        ]
      },
      {
        text: '附录',
        collapsed: false,
        items: [
          { text: 'A · 术语表', link: '/附录/A-术语表' },
          { text: 'B · 框架对比', link: '/附录/B-框架对比' },
          { text: 'C · ORM 对比', link: '/附录/C-ORM对比' },
          { text: 'D · 推荐资源', link: '/附录/D-推荐资源' }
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
