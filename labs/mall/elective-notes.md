# 选修篇落地说明（第 45~49 章）

选修篇的 WebSocket、SSE 已落地到 mall 项目（见 src/gateway、src/sse）。

GraphQL / MCP / AI 三个主题的完整可运行代码，依赖官方包 API（迭代快，正文已标注"概念示意"），建议对照 docs.nestjs.com 的最新 API 落地。下面是核心代码骨架：

## ch47 GraphQL（@nestjs/graphql）

```typescript
@ObjectType()
export class Product {
  @Field() id: number;
  @Field() name: string;
  @Field() price: number;
}

@Resolver(() => Product)
export class ProductResolver {
  @Query(() => [Product])
  products() { return this.service.list(1, 10); }
}
```

## ch48 MCP Server（@nestjs/mcp）

```typescript
@Injectable()
export class OrderMcpTools {
  @MCPTool({ name: 'get-orders-count', description: '查询指定日期之后的订单数量' })
  async getOrdersCount(@MCPToolParam({ description: '开始日期' }) since: string) {
    return this.orderService.countSince(since);
  }
}
```

## ch49 AI 应用（@nestjs/ai）

```typescript
@Injectable()
export class DescriptionService {
  constructor(private readonly ai: AiService) {}
  async generate(productName: string) {
    const { text } = await this.ai.generateText({
      model: 'deepseek-chat',
      prompt: `为商品「${productName}」写一段卖点描述`,
    });
    return text;
  }
}
```

> 完整 API 以 docs.nestjs.com 最新文档为准。
