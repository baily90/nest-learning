# 第48章：MCP Server

## 引言

你想让 AI 助手（Claude、Cursor 等）能直接查你的电商数据——"帮我查昨天的订单量"。但 AI 助手不知道你的接口、数据库、业务。

MCP（Model Context Protocol）就是解决这个的：**把你的后端能力暴露成 AI 助手能调用的标准工具。** 这一章讲 MCP 是什么、工具怎么定义、权限怎么收紧。

---

## 一句话直觉解释

MCP 解决"让 AI 助手能发现并调用你的后端能力"——标准化的工具协议。

---

## 全景图：MCP 和普通 API 的区别

```text
普通 API：给人/前端写的 → 要写文档、前端适配
MCP：给 AI 写的 → 工具自带描述，AI 能自主发现和调用
```

> **我的见解**：MCP 是"给 AI 的 API"。普通 API 需要人读文档、理解参数、写调用代码；MCP 的工具自带 description，AI 能自主发现"有哪些工具、每个工具干嘛、参数什么意思"，然后按需调用。**关键区别在于"谁在消费这个接口"——人需要文档，AI 需要 description。**

---

## 第一块：定义 MCP 工具

```typescript
import { Injectable } from '@nestjs/common';

@Injectable()
export class OrderMcpTools {
  @MCPTool({
    name: 'get-orders-count',
    description: '查询指定日期之后的订单数量',
  })
  async getOrdersCount(
    @MCPToolParam({ description: '开始日期，格式 YYYY-MM-DD' }) since: string,
  ) {
    return this.orderService.countSince(since);
  }

  @MCPTool({
    name: 'get-product',
    description: '按 ID 查询商品详情',
  })
  async getProduct(@MCPToolParam({ description: '商品 ID' }) id: number) {
    return this.productService.findById(id);
  }
}
```

关键机制：MCP 定义"工具发现 + 调用"协议。AI 助手通过 MCP 客户端连你的 server，发现有哪些工具、每个工具的参数（靠 description），然后按需调用。

---

## 第二块：工具描述——AI 的"接口文档"

这是 MCP 最关键的一点：**AI 完全靠 description 理解工具**。

```typescript
// ❌ 描述模糊，AI 会乱调
@MCPTool({ name: 'get-data', description: '查询数据' })

// ✅ 描述清楚，AI 才能正确调用
@MCPTool({
  name: 'get-orders-count',
  description: '查询指定日期之后的订单数量。since 参数是开始日期，格式 YYYY-MM-DD。',
})
```

> **我的见解**：MCP 有两个决定成败的细节。**① 工具描述**：AI 完全靠 description 理解"这工具干嘛、参数什么意思"——描述模糊，AI 就乱调。**对 AI 来说，description 就是"接口文档"**。**② 权限收紧**：只暴露"只读"或"白名单操作"，别把"删库"暴露出去。

---

## 第三块：权限收紧

MCP 是把你的服务给外部 AI 用，**权限失控的后果是 AI 拿着你的系统乱操作**：

```typescript
// ❌ 危险：暴露删库操作
@MCPTool({ name: 'delete-all-orders', description: '删除所有订单' })

// ✅ 安全：只暴露只读查询
@MCPTool({ name: 'get-orders-count', description: '查询订单数量（只读）' })
```

原则：**只暴露"只读"或"白名单操作"**，写操作（删除、修改）要极谨慎，配合服务端权限校验。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **MCP vs 普通 API** | 普通 API 给人（要文档）；MCP 给 AI（要 description）。 |
| **MCP Server vs MCP Client** | Server 暴露工具（你的后端）；Client 调用工具（AI 助手）。 |
| **工具描述 vs 权限** | 描述决定"AI 会不会用对"；权限决定"AI 能不能乱来"。 |

---

## 灵魂拷问

**Q1：MCP 和普通 API 有什么区别？**

普通 API 是给人/前端写的，要写文档、前端适配；MCP 是给 AI 写的，工具自带描述，AI 能自主发现和调用。**MCP 是"给 AI 的 API"。**

**Q2：为什么工具描述这么重要？**

因为 AI 完全靠 description 理解"这工具干嘛、参数什么意思"。描述模糊，AI 就会传错参数、误解用途。**对 AI 来说，description 就是"接口文档"。**

**Q3：为什么权限要收紧？**

MCP 把你的后端能力暴露给 AI，权限失控的后果是 AI 拿着你的系统乱操作（删库、改数据）。**只暴露只读/白名单操作，写操作极谨慎。**

---

## 最佳实践

**DO ✅**

- 工具描述写清楚（AI 靠它理解工具）。
- 权限收紧：只暴露只读/白名单操作。
- 服务端做权限校验。

**DON'T ❌**

- 不要暴露"删库"类危险操作。
- 不要描述模糊，让 AI 误解用途。
- 不要不做服务端权限校验。

---

## 踩坑与排障

**坑：AI 乱调工具，触发危险操作**

- **症状**：AI 把只读查询工具用出副作用，或调了不该调的工具。
- **根因**：工具暴露面过大，或描述让 AI 误解用途。
- **修复**：只暴露必要的只读/白名单工具，描述写清边界，服务端做权限校验。

---

## 本章小结

- MCP 把后端能力暴露成 AI 可发现、可调用的标准工具。
- 工具描述要清楚（AI 靠它理解），权限要收紧（防 AI 乱来）。

**它在请求链上的位置**：MCP 是"给 AI 的入口"——不走常规 HTTP 请求链，而是 AI 通过 MCP 协议调用你的后端工具。

下一章讲 AI 应用：在 NestJS 里用语言模型、构建 Agent。
