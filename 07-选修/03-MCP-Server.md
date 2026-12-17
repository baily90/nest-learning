# 选修：MCP Server

## 引言

你想让 AI 助手（Claude、Cursor 等）能直接查你的电商数据——"帮我查昨天的订单量"。但 AI 助手不知道你的接口、数据库、业务。

MCP（Model Context Protocol）就是解决这个的：**把你的后端能力暴露成 AI 助手能调用的标准工具。**

## 核心概念

### 一句话说清它解决什么问题

**MCP 解决"让 AI 助手能发现并调用你的后端能力"的问题——标准化的工具协议。**

### 深入原理（机制级）

Nest 用 `@nestjs/mcp` 把服务端能力暴露成 MCP 工具：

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

### 行业最佳实践怎么用

- **工具描述要写清楚**：AI 靠 description 理解工具用途和参数，描述模糊 AI 就乱调。
- **权限收紧**：只暴露"只读"或"白名单操作"，别把"删库"暴露出去。
- **和 @nestjs/ai 配合**：MCP 是"把你的服务给外部 AI 用"（本章），@nestjs/ai 是"在你的服务里用 AI"（下一章）。

## 灵魂拷问

**Q1：MCP 和普通 API 有什么区别？**

普通 API 是给人/前端写的，要写文档、前端适配；MCP 是给 AI 写的，工具自带描述，AI 能自主发现和调用。**MCP 是"给 AI 的 API"。**

**Q2：为什么工具描述这么重要？**

因为 AI 完全靠 description 理解"这工具干嘛、参数什么意思"。描述模糊，AI 就会传错参数、误解用途。**对 AI 来说，description 就是"接口文档"。**

## 踩坑与排障

**坑：AI 乱调工具，触发危险操作**

- **症状**：AI 把只读查询工具用出副作用，或调了不该调的工具。
- **根因**：工具暴露面过大，或描述让 AI 误解用途。
- **修复**：只暴露必要的只读/白名单工具，描述写清边界，服务端做权限校验。

## 本章小结

- MCP 把后端能力暴露成 AI 可发现、可调用的标准工具。
- 工具描述要清楚，权限要收紧。
