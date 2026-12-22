# 第45章：WebSockets 实时通信

## 引言

电商要做"库存实时变化推送给前端""客服实时聊天"。HTTP 是"请求-响应"，客户端不请求服务端就没法主动推消息。要做"服务端主动推送"，需要 WebSocket 这类长连接双向通信。

这一章讲 NestJS 的 WebSocket 支持（Gateway）。

---

## 一句话直觉解释

WebSocket 解决"服务端主动推送、双向实时通信"——HTTP 做不到的实时场景。

---

## Gateway 是什么

Nest 用 `@nestjs/websockets`，核心是 **Gateway**：

```typescript
@WebSocketGateway({ cors: true })
export class StockGateway {
  @WebSocketServer() server: Server;

  @SubscribeMessage('subscribe-stock')
  handleSubscribe(client: Socket, productId: number) {
    client.join(`stock-${productId}`);   // 加入房间
    return `已订阅商品 ${productId}`;
  }

  notifyStockChange(productId: number, stock: number) {
    this.server.to(`stock-${productId}`).emit('stock-changed', { productId, stock });
  }
}
```

关键机制：

- **适配器可换**：底层用 Socket.IO 或 ws 适配器。
- **房间（room）**：`client.join(room)` 分组，`server.to(room).emit()` 定向推送——库存变化只推给订阅了该商品的客户端。
- **关卡同构**：Gateway 里也能用管道、守卫、拦截器（第 5~11 章那套在 WebSocket 里同样存在）。

---

## HTTP vs WebSocket vs SSE

| 方式 | 方向 | 适用 |
|------|------|------|
| **HTTP** | 请求-响应 | 常规接口 |
| **WebSocket** | 双向实时 | 聊天、协作、实时推送 |
| **SSE** | 服务端→客户端单向 | 单向推送（下一章讲） |

> **我的见解**：能单向就别用双向。单向推送（服务端→客户端）用 SSE 更简单——走 HTTP、自动重连、不用维护连接状态；双向实时（聊天、协作）才用 WebSocket。**很多人一上来就 WebSocket，其实很多场景 SSE 就够了。**

---

## 心跳与断线重连

连接会断（网络、代理超时）。客户端要重连，服务端要心跳检测死连接：

- **心跳**：定期发 ping，发现死连接就清理或重连。
- **断线重连**：客户端自动重连。

> **我的见解**：WebSocket 连接"看似长连接，实则易断"。代理、负载均衡会静默断开闲置连接，两端都不知道。**心跳是"检测半开连接"的手段，断线重连是标配**——不加这两样，生产上连接会莫名其妙地断。

---

## 灵魂拷问

**Q1：WebSocket 和 SSE 怎么选？**

单向推送（服务端→客户端）用 SSE，简单、走 HTTP、自动重连；双向实时（聊天、协作）用 WebSocket。**能单向就别用双向，SSE 更简单。**

**Q2：WebSocket 为什么需要心跳？**

因为代理、负载均衡会静默断开闲置连接，而两端都不知道。心跳定期发 ping，发现死连接就清理或重连。**心跳是"检测半开连接"的手段。**

---

## 最佳实践

**DO ✅**

- HTTP 做"请求-响应"，WebSocket 做"实时推送"，两者并存。
- 心跳 + 断线重连是标配。
- 消息要幂等 + 有序列号。

**DON'T ❌**

- 不要单向推送也硬上 WebSocket（SSE 更简单）。
- 不要 WebSocket 连接不做鉴权（handleConnection 里查 token）。

---

## 踩坑与排障

**坑：WebSocket 连接频繁断开**

- **症状**：客户端连上一会儿就断，要不断重连。
- **根因**：负载均衡/反向代理没配 WebSocket 升级支持，或没心跳保活。
- **修复**：代理配 Upgrade 头支持；加心跳保活；客户端做断线重连。

---

## 本章小结

- Gateway 是 WebSocket 版的 controller，底层适配器可换 Socket.IO/ws。
- 房间（room）做定向推送；HTTP 和 WebSocket 并存。
- 心跳和重连是标配。

**它在请求链上的位置**：WebSocket 是请求链之外的"长连接通道"——不走 HTTP 请求-响应，而是维持一条双向连接。
