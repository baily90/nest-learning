# 第46章：SSE 服务端推送

## 引言

电商的"库存实时变化推送"——服务端主动把变化推给前端。上一章讲了 WebSocket，但如果是**单向推送**（服务端→客户端），有更简单的方案：SSE（Server-Sent Events）。

这一章讲 SSE：它和 WebSocket 的区别、在 Nest 里怎么实现、事件怎么组织。

---

## 一句话直觉解释

SSE 是"服务端单向推送"的轻量方案——走 HTTP，自动重连，比 WebSocket 简单得多。

---

## 全景图：SSE 和 WebSocket 的区别

| 维度 | SSE | WebSocket |
|------|-----|-----------|
| 方向 | 服务端→客户端（单向） | 双向 |
| 协议 | 普通 HTTP | 独立协议（需 Upgrade） |
| 重连 | 自动（浏览器内置） | 需手动 |
| 复杂度 | 低 | 高 |
| 适用 | 单向推送（通知、行情、进度） | 聊天、协作 |

> **我的见解**：这是很多人忽略的简单方案。**80% 的"实时推送"其实是单向的**（库存变化、消息通知、进度更新），根本用不到 WebSocket 的双向能力。**能单向就别用双向，SSE 更简单**——走 HTTP、自动重连、不用维护连接状态。

---

## 第一块：Nest 里实现 SSE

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

## 第二块：事件类型与命名

SSE 支持给事件命名，客户端好区分：

```typescript
@Sse('stock')
stockUpdates(): Observable<MessageEvent> {
  return interval(1000).pipe(
    map((i) => ({
      type: 'stock-update',   // 事件类型
      data: { stock: i },
    })),
  );
}
```

```typescript
// 前端按事件类型监听
const es = new EventSource('/events/stock');
es.addEventListener('stock-update', (e) => console.log(JSON.parse(e.data));
```

---

## 第三块：从业务事件推 SSE

实际场景中，SSE 不是定时轮询，而是"业务事件触发推送"。用 RxJS Subject 桥接：

```typescript
import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

@Injectable()
export class StockService {
  private stockSubject = new Subject<{ productId: number; stock: number }>();

  // 业务方法：库存变化时触发
  changeStock(productId: number, stock: number) {
    this.stockSubject.next({ productId, stock });
  }

  getStockStream() {
    return this.stockSubject.asObservable();
  }
}
```

```typescript
@Sse('stock')
stockUpdates(): Observable<MessageEvent> {
  return this.stockService.getStockStream().pipe(
    map((s) => ({ data: s })),
  );
}
```

> **我的见解**：这是 SSE 的正确用法——**不是定时轮询，而是业务事件驱动**。库存变化 → Subject.next → 推给所有 SSE 连接。定时轮询（interval）只是演示方便，生产上应该是"有事才推"。Subject 就是那个"从业务到 SSE 连接"的桥。

---

## 概念辨析

| 易混点 | 区别 |
|--------|------|
| **SSE vs WebSocket** | SSE 单向、走 HTTP、自动重连；WebSocket 双向、独立协议。 |
| **SSE vs 轮询** | SSE 服务端主动推；轮询客户端定时问。SSE 更实时、省资源。 |
| **EventSource vs fetch** | EventSource 专用于 SSE（自动重连）；fetch 是普通请求。 |

---

## 灵魂拷问

**Q1：什么时候用 SSE，什么时候用 WebSocket？**

单向推送（服务端→客户端）用 SSE；双向实时（聊天、协作）用 WebSocket。**判断标准：客户端要不要往回发消息？不要就用 SSE。**

**Q2：SSE 和轮询有什么区别？**

轮询是客户端定时问"有没有新数据"（浪费请求、延迟高）；SSE 是服务端主动推"有新数据了"（实时、省资源）。**SSE 把"拉"变成"推"。**

---

## 最佳实践

**DO ✅**

- 单向推送用 SSE，简单可靠。
- 业务事件驱动推送（Subject），不是定时轮询。
- 事件带类型，客户端好区分。

**DON'T ❌**

- 不要单向推送也硬上 WebSocket（过度设计）。
- 不要用定时轮询模拟实时推送。

---

## 踩坑与排障

**坑：SSE 连接在代理后被缓冲，消息不实时**

- **症状**：SSE 消息延迟到达，或攒一批才到。
- **根因**：反向代理（nginx）缓冲了响应。
- **修复**：nginx 配 `proxy_buffering off`，`X-Accel-Buffering: no` 响应头。

---

## 本章小结

- SSE 是单向推送的轻量方案，走 HTTP、自动重连。
- 业务事件驱动推送（Subject），不是定时轮询。
- 能单向就别用双向，SSE 比 WebSocket 简单。

**它在请求链上的位置**：SSE 是"长连接单向流"——和 WebSocket 一样，在请求链之外维持一条连接，但只服务端往客户端推。

下一章讲 GraphQL：前端要什么字段，由前端声明。
