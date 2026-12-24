# 第45章：WebSockets 实时通信

## 引言

电商要做"库存实时变化推送给前端""客服实时聊天"。HTTP 是"请求-响应"，客户端不请求服务端就没法主动推消息。要做"服务端主动推送"，需要 WebSocket 这类长连接双向通信。

这一章讲 NestJS 的 WebSocket 支持（Gateway）：怎么建 Gateway、怎么收/发消息、房间机制、鉴权、心跳重连，以及和 SSE 的取舍。

---

## 一句话直觉解释

WebSocket 解决"服务端主动推送、双向实时通信"——HTTP 做不到的实时场景。

---

## 全景图：Gateway 是什么

Gateway 是"WebSocket 版的 controller"——它监听 WebSocket 连接，处理客户端发来的消息，也能主动推消息给客户端：

```text
客户端 <────── WebSocket 长连接 ──────> Gateway
         ── 发消息（@SubscribeMessage）──>
         <── 推消息（server.emit）────
```

---

## 第一块：创建 Gateway

### @nestjs/websockets 是什么、怎么装

`@nestjs/websockets` 是 Nest 官方的 WebSocket 包，底层基于 Socket.IO，核心是 **Gateway**（WebSocket 版的 controller）。几个关键装饰器：

| 东西 | 是什么 |
|------|--------|
| `@WebSocketGateway()` | 声明一个 Gateway（WebSocket 入口） |
| `@WebSocketServer()` | 拿到 Server 实例，用来主动推送 |
| `@SubscribeMessage('事件')` | 监听客户端发来的消息 |

```bash
npm i @nestjs/websockets @nestjs/platform-socket.io socket.io
```

```typescript
import { WebSocketGateway, WebSocketServer, SubscribeMessage } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: true })   // 允许跨域
export class StockGateway {
  @WebSocketServer() server: Server;

  @SubscribeMessage('subscribe-stock')
  handleSubscribe(client: Socket, productId: number) {
    client.join(`stock-${productId}`);   // 加入房间
    return `已订阅商品 ${productId}`;
  }

  // 主动推送到房间
  notifyStockChange(productId: number, stock: number) {
    this.server.to(`stock-${productId}`).emit('stock-changed', { productId, stock });
  }
}
```

关键机制：

- `@WebSocketGateway()` 声明一个 Gateway，底层默认用 Socket.IO。
- `@SubscribeMessage('事件名')` 监听客户端发来的消息，类似 controller 的 `@Get`。
- `@WebSocketServer()` 拿到 Server 实例，用它主动推送。
- 方法返回的值会自动回传给客户端（类似 controller 的 return）。

---

## 第二块：房间（room）——定向推送

`client.join(room)` 分组，`server.to(room).emit()` 定向推送：

```typescript
// 客户端订阅商品 1 的库存
@SubscribeMessage('subscribe-stock')
subscribe(client: Socket, productId: number) {
  client.join(`stock-${productId}`);   // 加入"商品1"的房间
}

// 商品 1 库存变化，只推给订阅了商品 1 的客户端
notifyStockChange(productId: number, stock: number) {
  this.server.to(`stock-${productId}`).emit('stock-changed', { productId, stock });
}
```

关键机制：房间是 WebSocket 的"分组机制"。没有房间，库存变化要推给所有连接（浪费且泄露）；有了房间，**只推给订阅了该商品的客户端**。

---

## 第三块：连接鉴权

WebSocket 连接和 HTTP 请求一样需要鉴权，在 `handleConnection` 里做：

```typescript
import { WebSocketGateway, OnGatewayConnection } from '@nestjs/websockets';

@WebSocketGateway({ cors: true })
export class StockGateway implements OnGatewayConnection {
  handleConnection(client: Socket) {
    // 连接鉴权：查 token（客户端在 handshake.auth 里带）
    const token = client.handshake.auth?.token;
    if (!token) {
      client.disconnect();   // 没 token 直接断开
    }
  }
}
```

客户端连接时带 token：

```typescript
const socket = io('http://localhost:3000', {
  auth: { token: 'xxx' },   // 握手时带 token
});
```

---

## 第四块：心跳与断线重连

连接会断（网络、代理超时）。这是 WebSocket 生产上最大的坑：

- **心跳**：定期发 ping，发现死连接就清理。
- **断线重连**：客户端自动重连。

```typescript
// 客户端（Socket.IO 自带心跳和重连，通常不用手动配）
const socket = io('http://localhost:3000', {
  reconnection: true,          // 断线重连
  reconnectionAttempts: 5,     // 重连次数
  reconnectionDelay: 1000,     // 重连间隔
});
```

---

## 第五块：适配器可换

底层默认 Socket.IO，也可以换 ws：

```typescript
// 默认：Socket.IO（功能全，房间、重连都有）
@WebSocketGateway()

// 换 ws（更轻量，但房间/重连要自己实现）
@WebSocketGateway({ adapter: new WsAdapter() })
```

> **我的见解**：默认 Socket.IO 就对了。它自带房间、断线重连、心跳，省你一大堆事。换 ws 的唯一理由是"极致轻量"，但那意味着房间、重连、心跳全要自己写。**除非有明确的性能诉求，否则别折腾。**

---

## HTTP vs WebSocket vs SSE

| 方式 | 方向 | 适用 |
|------|------|------|
| **HTTP** | 请求-响应 | 常规接口 |
| **WebSocket** | 双向实时 | 聊天、协作、实时推送 |
| **SSE** | 服务端→客户端单向 | 单向推送（下一章讲） |

> **我的见解**：能单向就别用双向。单向推送（服务端→客户端）用 SSE 更简单——走 HTTP、自动重连、不用维护连接状态；双向实时（聊天、协作）才用 WebSocket。**很多人一上来就 WebSocket，其实很多场景 SSE 就够了。**

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **Gateway vs Controller** | Gateway 处理 WebSocket 消息；Controller 处理 HTTP 请求。 |
| **房间 vs 广播** | 房间定向推送（to(room)）；广播推给所有人（emit 不加 to）。 |
| **WebSocket vs SSE** | WebSocket 双向；SSE 单向（服务端→客户端）。 |
| **Socket.IO vs ws** | Socket.IO 功能全（房间/重连/心跳）；ws 轻量但功能要自己写。 |

---

## 灵魂拷问

**Q1：WebSocket 和 SSE 怎么选？**

单向推送（服务端→客户端）用 SSE，简单、走 HTTP、自动重连；双向实时（聊天、协作）用 WebSocket。**能单向就别用双向，SSE 更简单。**

**Q2：WebSocket 为什么需要心跳？**

因为代理、负载均衡会静默断开闲置连接，而两端都不知道。心跳定期发 ping，发现死连接就清理或重连。**心跳是"检测半开连接"的手段。**

**Q3：为什么库存推送要用房间，而不是广播？**

广播会把"商品 1 的库存变化"推给所有连接，浪费带宽，还泄露"商品 2 的订阅者"不该看到的数据。房间让**只推给订阅了该商品的客户端**，精准且安全。

---

## 最佳实践

**DO ✅**

- HTTP 做"请求-响应"，WebSocket 做"实时推送"，两者并存。
- 用房间（room）做定向推送，别广播。
- 连接鉴权（handleConnection 查 token）。
- 心跳 + 断线重连是标配。

**DON'T ❌**

- 不要单向推送也硬上 WebSocket（SSE 更简单）。
- 不要 WebSocket 连接不做鉴权。
- 不要所有消息都广播（浪费 + 泄露）。

---

## 踩坑与排障

**坑：WebSocket 连接频繁断开**

- **症状**：客户端连上一会儿就断，要不断重连。
- **根因**：负载均衡/反向代理没配 WebSocket 升级支持，或没心跳保活。
- **修复**：代理配 Upgrade 头支持；加心跳保活；客户端做断线重连。

**坑：连接没鉴权，任何人都能连**

- **症状**：没带 token 的客户端也能连上 WebSocket。
- **根因**：Gateway 没实现 handleConnection 做鉴权。
- **修复**：handleConnection 里查 token，没 token 直接 disconnect。

---

## 本章小结

- Gateway 是 WebSocket 版的 controller，底层适配器可换 Socket.IO/ws。
- 房间（room）做定向推送；连接鉴权在 handleConnection。
- 心跳和重连是标配；能单向就别用双向（SSE 更简单）。

**它在请求链上的位置**：WebSocket 是请求链之外的"长连接通道"——不走 HTTP 请求-响应，而是维持一条双向连接。

下一章讲 SSE：单向推送的轻量方案。
