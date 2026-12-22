# 第48章：MCP Server

## 引言

你想让 AI 助手（Claude、Cursor 等）能直接查你的电商数据——"帮我查昨天的订单量"。但 AI 助手不知道你的接口、数据库、业务。

MCP（Model Context Protocol）就是解决这个的：**把你的后端能力暴露成 AI 助手能调用的标准工具。**

---

## 一句话直觉解释

MCP 解决"让 AI 助手能发现并调用你的后端能力"——标准化的工具协议。

---

## 在 Nest 里暴露 MCP 工具

```typescript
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
}
```

关键机制：MCP 定义"工具发现 + 调用"协议。AI 助手通过 MCP 客户端连你的 server，发现有哪些工具、每个工具的参数（靠 description），然后按需调用。

---

## 两个关键：描述要清楚，权限要收紧

> **我的见解**：MCP 有两个决定成败的细节。**① 工具描述**：AI 完全靠 description 理解"这工具干嘛、参数什么意思"——描述模糊，AI 就乱调。对 AI 来说，description 就是"接口文档"。**② 权限收紧**：只暴露"只读"或"白名单操作"，别把"删库"暴露出去。**MCP 是把你的服务给外部 AI 用，权限失控的后果是 AI 拿着你的系统乱操作。**

---

## 灵魂拷问

**Q1：MCP 和普通 API 有什么区别？**

普通 API 是给人/前端写的，要写文档、前端适配；MCP 是给 AI 写的，工具自带描述，AI 能自主发现和调用。**MCP 是"给 AI 的 API"。**

**Q2：为什么工具描述这么重要？**

因为 AI 完全靠 description 理解"这工具干嘛、参数什么意思"。描述模糊，AI 就会传错参数、误解用途。**对 AI 来说，description 就是"接口文档"。**

---

## 最佳实践

**DO ✅**

- 工具描述写清楚。
- 权限收紧：只暴露只读/白名单操作。
- 服务端做权限校验。

**DON'T ❌**

- 不要暴露"删库"类危险操作。
- 不要描述模糊，让 AI 误解用途。

---

## 踩坑与排障

**坑：AI 乱调工具，触发危险操作**

- **症状**：AI 把只读查询工具用出副作用，或调了不该调的工具。
- **根因**：工具暴露面过大，或描述让 AI 误解用途。
- **修复**：只暴露必要的只读/白名单工具，描述写清边界，服务端做权限校验。

---

## 本章小结

- MCP 把后端能力暴露成 AI 可发现、可调用的标准工具。
- 工具描述要清楚，权限要收紧。

**它在请求链上的位置**：MCP 是"给 AI 的入口"——不走常规 HTTP 请求链，而是 AI 通过 MCP 协议调用你的后端工具。
