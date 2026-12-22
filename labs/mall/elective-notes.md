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

安装：`npm i @nestjs/ai @nestjs/resilience ai @ai-sdk/openai zod`

```typescript
// app.module.ts —— 注册模型
AiModule.forRoot({
  isGlobal: true,
  models: { default: openai('gpt-5') },
  defaults: { timeout: '30s', retry: { attempts: 3 } },
});

// 生成文本
@Injectable()
export class DescriptionService {
  constructor(private readonly ai: AiService) {}
  async generate(productName: string) {
    const { text } = await this.ai.generateText({
      label: 'generate-description',
      instructions: '你是电商文案助手。',
      prompt: `为商品「${productName}」写一段卖点描述`,
    });
    return text;
  }
}

// Agent Function：把 service 方法变成 AI 工具（走鉴权）
@Injectable()
export class OrdersTools {
  constructor(private readonly orders: OrdersService) {}

  @AgentFunction({
    name: 'find-order',
    description: '按 id 查询订单',
    inputSchema: z.object({ orderId: z.string().describe('订单 id') }),
  })
  async find({ orderId }: { orderId: string }) {
    return this.orders.findById(orderId);
  }
}

// 调用时列出工具 + 指定身份
const { text } = await this.ai.generateText({
  prompt: question,
  tools: ['find-order'],
  caller: { request },   // 以当前请求用户身份调用，走守卫鉴权
  maxSteps: 5,
});
```

> 完整 API 以 docs.nestjs.com 最新文档为准。
