# 微服务示例（第 40~44 章）

从单体 mall 拆出的微服务示例。每个服务独立构建、独立部署。

```text
microservices/
├── product-service/   # 商品服务（MessagePattern）
└── order-service/     # 订单服务（调用商品服务）
```

## 运行

```bash
# 终端 1：起商品服务
cd product-service && npm install && npm run start:dev

# 终端 2：起订单服务
cd order-service && npm install && npm run start:dev
```

默认用 TCP transport（第 40 章）。第 41 章演示换 Redis/RabbitMQ。
