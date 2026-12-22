# 第46章：SSE 服务端推送

## 引言

电商的"库存实时变化推送"——服务端主动把变化推给前端。上一章讲了 WebSocket，但如果是**单向推送**（服务端→客户端），有更简单的方案：SSE（Server-Sent Events）。

这一章讲 SSE：它和 WebSocket 的区别、在 Nest 里怎么实现。

---

## 一句话直觉解释

SSE 是"服务端单向推送"的轻量方案——走 HTTP，自动重连，比 WebSocket 简单得多。

---

## SSE 和 WebSocket 的区别

| 维度 | SSE | WebSocket |
|------|-----|-----------|
| 方向 | 服务端→客户端（单向） | 双向 |
| 协议 | 普通 HTTP | 独立协议（需 Upgrade） |
| 重连 | 自动 | 需手动 |
| 复杂度 | 低 | 高 |
| 适用 | 单向推送（通知、行情） | 聊天、协作 |

> **我的见解**：这是很多人忽略的简单方案。**80% 的"实时推送"其实是单向的**（库存变化、消息通知、进度更新），根本用不到 WebSocket 的双向能力。**能单向就别用双向，SSE 更简单**——走 HTTP、自动重连、不用维护连接状态。

---

## Nest 里实现 SSE

```typescript
import { Controller, Sse } from '@nestjs/common';
import { Observable, interval, map } from 'rxjs';

@Controller('events')
export class EventsController {
  @Sse('stock')   // GET /events/stock
  stockUpdates(): Observable<MessageEvent> {
    return interval(1000).pipe(
      map((i) => ({ data: { stock: Math.floor(Math.random() * 100) } })),
    );
  }
}
```

关键机制：`@Sse()` 返回一个 Observable，每次 emit 就推送一条消息给客户端。前端用 `EventSource` 接收：

```typescript
const es = new EventSource('/events/stock');
es.onmessage = (e) => console.log(JSON.parse(e.data));
```

---

## 灵魂拷问

**Q1：什么时候用 SSE，什么时候用 WebSocket？**

单向推送（服务端→客户端）用 SSE；双向实时（聊天、协作）用 WebSocket。**判断标准：客户端要不要往回发消息？不要就用 SSE。**

---

## 最佳实践

**DO ✅**

- 单向推送用 SSE，简单可靠。
- 服务端推事件时带事件类型，客户端好区分。

**DON'T ❌**

- 不要单向推送也硬上 WebSocket（过度设计）。

---

## 本章小结

- SSE 是单向推送的轻量方案，走 HTTP、自动重连。
- 能单向就别用双向，SSE 比 WebSocket 简单。

**它在请求链上的位置**：SSE 是"长连接单向流"——和 WebSocket 一样，在请求链之外维持一条连接，但只服务端往客户端推。
