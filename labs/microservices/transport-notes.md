# Transport 选型（第 41 章）

三种 transport 的启动配置对比（业务代码完全一样，只改 createMicroservice 的 transport 参数）：

```typescript
// TCP（默认，第 40 章）
{ transport: Transport.TCP, options: { port: 3001 } }

// Redis
{ transport: Transport.REDIS, options: { host: 'localhost', port: 6379 } }

// RabbitMQ（可靠消息）
{
  transport: Transport.RMQ,
  options: {
    urls: ['amqp://localhost:5672'],
    queue: 'product_queue',
    queueOptions: { durable: true },
    noAck: false,
  },
}
```

换 transport 只需：改 main.ts 的配置 + 装对应依赖（如 @nestjs/microservices 已内置 Redis/RMQ transport，只需装 amqplib 等底层库）。

决策树见正文第 41 章。
